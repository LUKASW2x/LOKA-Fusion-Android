package com.lokafusion.android

import android.app.Activity
import android.os.Bundle
import android.util.Log
import android.webkit.WebView
import android.webkit.WebViewClient
import com.chaquo.python.Python
import com.chaquo.python.android.AndroidPlatform

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = true
            webViewClient = WebViewClient()
        }

        setContentView(webView)

        try {
            if (!Python.isStarted()) {
                Python.start(AndroidPlatform(this))
            }

            val result = Python.getInstance()
                .getModule("runtime_check")
                .callAttr("run")
                .toString()

            Log.i("LOKA_FUSION", result)
        } catch (error: Exception) {
            Log.e("LOKA_FUSION", "Python startup failed", error)
        }

        webView.loadUrl("file:///android_asset/interface/index.html")
    }
}
