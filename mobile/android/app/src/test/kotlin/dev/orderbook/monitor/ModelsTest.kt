package dev.orderbook.monitor

import com.google.gson.Gson
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ModelsTest {
    /** compare.json is a response of the Python API serving the parity fixture books. */
    @Test
    fun decodesACompareResponse() {
        val json = javaClass.getResource("/compare.json")!!.readText()
        val result = Gson().fromJson(json, Comparison::class.java)

        assertEquals("SOL", result.symbol)
        assertEquals(listOf("binance", "coinbase"), result.exchanges.map { it.exchange })
        assertNull(result.exchanges[1].slipBuy10kBps)
        assertEquals("N/A", formatBps(result.exchanges[1].slipBuy10kBps))
        assertEquals("0.2000 bps", formatBps(result.exchanges[0].spreadBps))
    }
}
