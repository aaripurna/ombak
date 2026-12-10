package com.nawa.ombak

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * Downloads a release APK and hands it to Android's package installer.
 *
 * Exposed to the web UI as `window.OmbakAndroid`. Progress comes back as `ombak-update` window
 * events with detail `{ state, progress?, message? }`, where state is downloading | permission |
 * installing | error. Opening the APK link in a browser instead is unreliable: Custom Tabs
 * download the file and then never offer to install it.
 */
class ApkUpdater(private val activity: Activity, private val webView: WebView) {
  private val dir = File(activity.cacheDir, "updates")
  private val apk = File(dir, "ombak.apk")
  @Volatile private var busy = false
  @Volatile private var waitingForPermission = false

  @JavascriptInterface
  fun install(url: String) {
    // Only release assets from GitHub: this bridge must not install anything else.
    if (!url.startsWith("https://github.com/") || !url.contains("/releases/download/")) {
      emit("error", message = "Not a GitHub release link")
      return
    }
    if (busy) return
    busy = true
    Thread {
      try {
        download(url)
        val info = activity.packageManager.getPackageArchiveInfo(apk.path, 0)
        if (info?.packageName != activity.packageName) {
          apk.delete()
          throw IllegalStateException("The download isn't an Ombak APK")
        }
        activity.runOnUiThread { installOrAskPermission() }
      } catch (e: Exception) {
        emit("error", message = e.message ?: "Download failed")
      } finally {
        busy = false
      }
    }.start()
  }

  /** Called from MainActivity.onResume: picks up after the user allowed installs in Settings. */
  fun onResume() {
    if (waitingForPermission && canInstall()) installOrAskPermission()
  }

  private fun download(url: String) {
    dir.mkdirs()
    val part = File(dir, "ombak.apk.part")
    // GitHub redirects release downloads to its CDN; follow a few hops by hand, HTTPS only.
    var target = URL(url)
    var conn: HttpURLConnection
    var hops = 0
    while (true) {
      conn = target.openConnection() as HttpURLConnection
      conn.instanceFollowRedirects = false
      conn.connectTimeout = 15_000
      conn.readTimeout = 30_000
      if (conn.responseCode !in 300..399) break
      val next = conn.getHeaderField("Location") ?: throw IllegalStateException("Bad redirect")
      conn.disconnect()
      target = URL(target, next)
      if (target.protocol != "https" || ++hops > 5) throw IllegalStateException("Bad redirect")
    }
    if (conn.responseCode != 200) throw IllegalStateException("Download failed (HTTP ${conn.responseCode})")
    val total = conn.contentLengthLong
    var done = 0L
    var lastPct = -1
    conn.inputStream.use { input ->
      part.outputStream().use { out ->
        val buf = ByteArray(64 * 1024)
        while (true) {
          val n = input.read(buf)
          if (n < 0) break
          out.write(buf, 0, n)
          done += n
          val pct = if (total > 0) (done * 100 / total).toInt() else -1
          if (pct != lastPct) {
            lastPct = pct
            emit("downloading", progress = if (total > 0) done.toDouble() / total else null)
          }
        }
      }
    }
    conn.disconnect()
    if (!part.renameTo(apk)) {
      apk.delete()
      if (!part.renameTo(apk)) throw IllegalStateException("Couldn't save the update")
    }
  }

  private fun canInstall() =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.O || activity.packageManager.canRequestPackageInstalls()

  private fun installOrAskPermission() {
    if (!apk.exists()) return
    if (!canInstall()) {
      // Android 8+: the user allows "Install unknown apps" for Ombak once, in Settings.
      waitingForPermission = true
      emit("permission")
      activity.startActivity(
        Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${activity.packageName}"))
      )
      return
    }
    waitingForPermission = false
    val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.fileprovider", apk)
    val intent = Intent(Intent.ACTION_VIEW)
      .setDataAndType(uri, "application/vnd.android.package-archive")
      .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    emit("installing")
    activity.startActivity(intent)
  }

  private fun emit(state: String, progress: Double? = null, message: String? = null) {
    val detail = JSONObject().put("state", state)
    if (progress != null) detail.put("progress", progress)
    if (message != null) detail.put("message", message)
    val js = "window.dispatchEvent(new CustomEvent('ombak-update', { detail: $detail }))"
    activity.runOnUiThread { webView.evaluateJavascript(js, null) }
  }
}
