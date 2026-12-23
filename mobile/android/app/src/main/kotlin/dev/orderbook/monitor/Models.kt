package dev.orderbook.monitor

import com.google.gson.annotations.SerializedName
import java.util.Locale

// Mirrors of the Pydantic models in app/api.py. All metrics are computed by the server.

/** One book: a row of /history (has `id`) or a live entry of /compare (no `id`). */
data class BookMetrics(
    val id: Long?,
    @SerializedName("ts_utc") val tsUtc: String,
    val exchange: String,
    val symbol: String,
    @SerializedName("best_bid") val bestBid: Double,
    @SerializedName("best_ask") val bestAsk: Double,
    val mid: Double,
    @SerializedName("spread_bps") val spreadBps: Double,
    @SerializedName("depth_bid_10bps") val depthBid10bps: Double,
    @SerializedName("depth_ask_10bps") val depthAsk10bps: Double,
    @SerializedName("imbalance_10bps") val imbalance10bps: Double,
    /** null when the book was too thin to fill $10k. */
    @SerializedName("slip_buy_10k_bps") val slipBuy10kBps: Double?,
    @SerializedName("slip_sell_10k_bps") val slipSell10kBps: Double?,
    @SerializedName("bid_reach_bps") val bidReachBps: Double,
    @SerializedName("ask_reach_bps") val askReachBps: Double,
    @SerializedName("depth_is_lower_bound") val depthIsLowerBound: Boolean,
)

data class Health(val status: String, val snapshots: Int)

data class Comparison(
    val symbol: String,
    @SerializedName("ts_utc") val tsUtc: String,
    val note: String,
    val exchanges: List<BookMetrics>,
)

fun formatBps(value: Double?): String =
    if (value == null) "N/A" else String.format(Locale.US, "%.4f bps", value)
