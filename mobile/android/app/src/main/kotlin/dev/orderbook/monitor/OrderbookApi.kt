package dev.orderbook.monitor

import java.util.concurrent.TimeUnit
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.GET
import retrofit2.http.Path
import retrofit2.http.Query

const val DEFAULT_BASE_URL = "https://orderbook-liquidity-monitor.onrender.com/"

/** Read-only: GET requests only, no key. */
interface OrderbookApi {
    @GET("health")
    suspend fun health(): Health

    @GET("compare/{symbol}")
    suspend fun compare(@Path("symbol") symbol: String): Comparison

    /** Stored rows, newest first. */
    @GET("history/{exchange}/{symbol}")
    suspend fun history(
        @Path("exchange") exchange: String,
        @Path("symbol") symbol: String,
        @Query("minutes") minutes: Int = 60,
        @Query("limit") limit: Int = 60,
    ): List<BookMetrics>

    companion object {
        fun create(baseUrl: String = DEFAULT_BASE_URL): OrderbookApi =
            Retrofit.Builder()
                .baseUrl(if (baseUrl.endsWith("/")) baseUrl else "$baseUrl/")
                // A free host can take a while to wake up.
                .client(OkHttpClient.Builder().readTimeout(60, TimeUnit.SECONDS).build())
                .addConverterFactory(GsonConverterFactory.create())
                .build()
                .create(OrderbookApi::class.java)
    }
}
