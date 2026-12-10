package com.nawa.ombak

import android.graphics.Color
import android.os.Bundle
import android.webkit.WebView
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  private var updater: ApkUpdater? = null

  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    updater = ApkUpdater(this, webView).also { webView.addJavascriptInterface(it, "OmbakAndroid") }
  }

  override fun onResume() {
    super.onResume()
    updater?.onResume()
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    // The UI is always dark: light status/nav bar icons on a transparent bar.
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
    )
    super.onCreate(savedInstanceState)
  }
}
