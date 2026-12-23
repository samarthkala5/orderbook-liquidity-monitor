package dev.orderbook.monitor

import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** One screen, built in code: URL, symbol buttons and a text report. */
class MainActivity : ComponentActivity() {
    private var symbol = "BTC"
    private var polling: Job? = null
    private lateinit var urlField: EditText
    private lateinit var report: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        urlField = EditText(this).apply {
            setText(DEFAULT_BASE_URL)
            setSingleLine()
        }
        report = TextView(this).apply { textSize = 16f }
        val buttons = LinearLayout(this).apply {
            for (name in listOf("BTC", "ETH", "SOL")) {
                addView(Button(context).apply {
                    text = name
                    setOnClickListener {
                        symbol = name
                        start()
                    }
                })
            }
        }
        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 32, 32, 32)
            listOf<View>(urlField, buttons, report).forEach { addView(it) }
        }
        setContentView(ScrollView(this).apply {
            fitsSystemWindows = true
            addView(column)
        })
        start()
    }

    /** Polls every 10 s while the screen is visible. A new call replaces the old loop. */
    private fun start() {
        polling?.cancel()
        val requested = symbol
        report.text = "Loading $requested..."
        polling = lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                while (true) {
                    report.text = load(requested)
                    delay(10_000)
                }
            }
        }
    }

    private suspend fun load(requested: String): String =
        try {
            val api = OrderbookApi.create(urlField.text.toString().trim())
            coroutineScope {
                val comparison = async { api.compare(requested) }
                val health = async { api.health() }
                val binance = async { api.history("binance", requested, limit = 5) }
                val coinbase = async { api.history("coinbase", requested, limit = 5) }
                buildString {
                    appendLine("$requested. Stored snapshots: ${health.await().snapshots}")
                    for (book in comparison.await().exchanges) {
                        appendLine()
                        appendLine(book.exchange.uppercase())
                        appendLine("Spread: ${formatBps(book.spreadBps)}")
                        appendLine("\$10k buy slip: ${formatBps(book.slipBuy10kBps)}")
                        appendLine("\$10k sell slip: ${formatBps(book.slipSell10kBps)}")
                    }
                    appendLine()
                    appendLine("Latest snapshots (UTC)")
                    (binance.await() + coinbase.await())
                        .sortedByDescending { it.tsUtc }
                        .forEach {
                            appendLine("${it.tsUtc.drop(11).take(8)}  ${it.exchange}  ${formatBps(it.spreadBps)}")
                        }
                }
            }
        } catch (error: CancellationException) {
            throw error
        } catch (error: Exception) {
            "Could not load: ${error.message}"
        }
}
