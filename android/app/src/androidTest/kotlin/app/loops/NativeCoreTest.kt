package app.loops

import android.os.Bundle
import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.FixMethodOrder
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.MethodSorters

/**
 * The core, native, on the device (CI runs these on
 * its emulator, android/emulator-native.sh). In name order: the samples
 * first, then a device change, then five minutes of play.
 *
 * Arguments (`am instrument -e NAME VALUE`): `wasm`, a line
 * tools/player-wasm.mjs printed for js/dlplayer.wasm (spaces as `_`), held
 * as the golden line is; `ahead`, lines android/ahead-lines.sh printed
 * (spaces as `_`, lines apart by `@`), each loop's render ahead read here as
 * dlrender read it; `seconds`, how long the play test plays (300);
 * `phase`, the seconds of each phase of the render ahead's test (20);
 * `pairs`, its pairs of phases (6); `control`, if `1`, keeps the render
 * ahead idle in both phases of a pair, to measure the emulator's own noise
 * (queue item K3).
 * Each test reports its figures as instrumentation status (`report`), which
 * the CI script copies into the run's summary.
 */
@RunWith(AndroidJUnit4::class)
@FixMethodOrder(MethodSorters.NAME_ASCENDING)
class NativeCoreTest {

    private val args: Bundle = InstrumentationRegistry.getArguments()

    private fun report(key: String, value: String) {
        Log.i("driftloom", "$key: $value")
        InstrumentationRegistry.getInstrumentation().sendStatus(0, Bundle().apply { putString(key, value) })
    }

    private fun seedOf(line: String): Long = line.split(' ').first { it.startsWith("seed=") }.substringAfter('=').toLong()

    /**
     * The render ahead (queue item 124d): each loop dlrender measured with `--ahead`, measured again by the
     * native core's second core, reads the same to three decimals (level and true peak).
     */
    @Test
    fun a_theRenderAheadReadsAsDlrender() {
        val lines = args.getString("ahead")?.split('@')?.map { it.replace('_', ' ') }?.filter { "ahead=" in it } ?: return
        for ((i, line) in lines.withIndex()) {
            val want = line.split(' ').first { it.startsWith("ahead=") }
            val got = NativeCore.measureLine(line)
            report("ahead$i", "${line.split(' ').filter { it.startsWith("seed=") || it.startsWith("quality=") || it.startsWith("layout=") || it.startsWith("rate=") }.joinToString(" ")}: native $got, dlrender $want")
            assertEquals(line, want, got)
        }
        assertTrue("at least two loops", lines.size >= 2)
    }

    /**
     * The golden loop, and the web's own line if CI gave one, rendered
     * offline through the JNI and the engine's own path at a callback's size:
     * the same samples, bit for bit, as every target and js/dlplayer.wasm.
     */
    @Test
    fun a_theSamplesAreTheWebs() {
        val lines = mutableListOf(BuildConfig.GOLDEN_LINE)
        args.getString("wasm")?.let { lines += it.replace('_', ' ') }
        for ((i, want) in lines.withIndex()) {
            val got = NativeCore.renderLine(want, 192)
            report("line$i", got)
            assertEquals(want, got)
        }
    }

    /**
     * A device change, as AAudio reports one: the stream closed and another
     * opened (the same path the error callback takes), and the loop plays on
     * through it with nothing late.
     */
    @Test
    fun b_aDeviceChangeReopensTheStream() {
        assertNull(NativeCore.start(true))
        assertNull(NativeCore.load(seedOf(BuildConfig.GOLDEN_LINE), ""))
        Thread.sleep(5_000)
        val before = NativeCore.figures()
        assertNull(NativeCore.reopen())
        Thread.sleep(5_000)
        val after = NativeCore.figures()
        report("reopen", after.toString())
        NativeCore.stop()
        assertTrue("the stream runs again", after.running)
        assertEquals(before.reopens + 1, after.reopens)
        assertTrue("callbacks go on after the reopen", after.callbacks > before.callbacks + 100)
        assertEquals("late notes", 0L, after.late)
        assertEquals(3, after.state)
    }

    /**
     * Five minutes of a seed playing natively: no underrun reported by
     * AAudio, no note late, missed or dropped; and the busiest callback's
     * time against its deadline, measured here, on this device (an emulator
     * in CI: its figures say nothing about a phone's).
     */
    @Test
    fun c_aSeedPlaysFiveMinutes() {
        val seconds = args.getString("seconds")?.toLongOrNull() ?: 300L
        assertNull(NativeCore.start(true))
        val before = NativeCore.figures()
        assertTrue(NativeCore.draws(20261117))
        assertTrue(NativeCore.resetBusiest())
        assertNull(NativeCore.load(seedOf(BuildConfig.GOLDEN_LINE), ""))
        var left = seconds
        while (left > 0) {
            val step = minOf(left, 30L)
            Thread.sleep(step * 1_000)
            left -= step
            report("at${seconds - left}s", NativeCore.figures().toString())
        }
        val after = NativeCore.figures()
        NativeCore.stop()
        report("played", after.toString())
        report("underruns", (after.underruns - before.underruns).toString())
        report("busiest", "%.4f".format(after.busiestShare))
        report("mean", "%.4f".format(after.meanShare))
        val played = (after.frames - before.frames).toDouble() / after.rate
        assertTrue("it played ${"%.1f".format(played)} s of $seconds", played > seconds * 0.95)
        assertEquals("underruns", before.underruns, after.underruns)
        assertEquals("late notes", before.late, after.late)
        assertEquals("missed notes", before.missed, after.missed)
        assertEquals("dropped notes", before.dropped, after.dropped)
        assertEquals("collisions", 0L, after.collisions)
        assertEquals("playing at the end", 3, after.state)
    }

    /** What the audio thread did over phases of one kind: its time, its mean share and busiest, its underruns. */
    private class Phases {
        var seconds = 0.0
        var spent = 0.0
        var busiest = 0.0
        var underruns = 0L
        var readings = 0
        var took = 0.0
        val mean get() = if (seconds > 0) spent / seconds else 0.0
        fun add(o: Phases) {
            seconds += o.seconds
            spent += o.spent
            busiest = maxOf(busiest, o.busiest)
            underruns += o.underruns
            readings += o.readings
            took += o.took
        }
        override fun toString() = "%.0f s, mean %.4f, busiest %.4f, underruns %d, readings %d%s".format(
            seconds, mean, busiest, underruns, readings, if (readings > 0) " (%.1f s each)".format(took / readings / 1000) else "",
        )
    }

    /** The render ahead's jobs asked so far, for their numbers. */
    private var jobs = 0

    /** The render ahead's answers in what the bridge has for the page (`measured`, `unmeasured`). */
    private fun answers(): List<org.json.JSONObject> {
        val batch = NativeCore.drain() ?: return emptyList()
        val a = org.json.JSONArray(batch)
        return (0 until a.length()).map { a.getJSONObject(it) }.filter { it.optString("type") in setOf("measured", "unmeasured") }
    }

    /**
     * One phase of [ms]: the audio thread's figures from a reset, with the render ahead measuring loop after
     * loop the whole time through the page's own message (`measuring`), or idle. The job in hand at the end is
     * waited out after the figures are read, so the next phase starts idle.
     *
     * Each phase starts the golden loop again from its top, so every phase plays the same music. The audio
     * thread's work follows the music (queue item K3): with the loop playing on, the idle phase and the
     * measuring phase played different bars, and idle against idle read from -4.6% to +6.3% by the pair,
     * the same pattern in every run.
     */
    private fun phase(ms: Long, measuring: Boolean, full: Boolean, into: Phases) {
        val seeds = listOf(1068550449L, 1794724683L, 176315227L)
        val rate = NativeCore.figures().rate
        var waiting = false
        val ask = {
            val id = ++jobs
            val seed = seeds[id % seeds.size]
            NativeCore.send("""{"type":"measure","job":{"id":$id,"seed":$seed,"ask":null,"wander":1,"salt":0,"rate":$rate,"layout":2,"full":$full}}""")
            waiting = true
        }
        assertNull(NativeCore.load(seedOf(BuildConfig.GOLDEN_LINE), ""))
        Thread.sleep(3_000)
        assertTrue(NativeCore.resetBusiest())
        Thread.sleep(200)
        val before = NativeCore.figures()
        val began = System.nanoTime()
        if (measuring) ask()
        while (System.nanoTime() - began < ms * 1_000_000) {
            Thread.sleep(50)
            for (a in answers()) {
                assertEquals("a reading: $a", "measured", a.getString("type"))
                into.readings++
                into.took += a.getDouble("took")
                waiting = false
                if (measuring) ask()
            }
        }
        val after = NativeCore.figures()
        val played = (after.frames - before.frames).toDouble() / after.rate
        into.seconds += played
        into.spent += after.meanShare * played
        into.busiest = maxOf(into.busiest, after.busiestShare)
        into.underruns += after.underruns - before.underruns
        val until = System.nanoTime() + 120_000_000_000L
        while (waiting && System.nanoTime() < until) {
            Thread.sleep(50)
            if (answers().isNotEmpty()) waiting = false
        }
        assertTrue("the last reading came", !waiting)
    }

    /**
     * The render ahead leaves the audio thread as it was (queue item 124d): a loop plays on full and on Lite,
     * in phases with the render ahead idle and measuring, one after the other, six of each. The underruns are
     * no more than 5% over the idle phases', and the audio thread's mean time against its deadline is within 5%
     * of the idle phases'. On an emulator, its figures say nothing about a phone's, but the second core competes
     * for the same processors.
     *
     * Queue item K3 measured it (CI's emulator, 2026-12-05). Idle against idle (`control`), six pairs read
     * +0.0% to +0.4% in all, each pair within 2.3%. Measuring costs a real 3% to 4% (the caches and the memory
     * are shared, and the emulator's audio thread is not real time), each pair from -0.7% to +5.4%. Three
     * pairs were too few for a 5% limit, so there are six.
     */
    @Test
    fun d_theRenderAheadLeavesTheAudioThreadAsItWas() {
        val ms = (args.getString("phase")?.toLongOrNull() ?: 20L) * 1_000
        val pairs = args.getString("pairs")?.toIntOrNull() ?: 6
        val control = args.getString("control") == "1"
        assertNull(NativeCore.start(true))
        for (full in listOf(true, false)) {
            val quality = if (full) "full" else "lite"
            NativeCore.send("""{"type":"init","quality":"$quality","layout":2}""")
            assertNull(NativeCore.load(seedOf(BuildConfig.GOLDEN_LINE), ""))
            Thread.sleep(5_000)
            answers()
            val idle = Phases()
            val measuring = Phases()
            val ratios = mutableListOf<Double>()
            repeat(pairs) {
                val a = Phases()
                val b = Phases()
                phase(ms, false, full, a)
                phase(ms, !control, full, b)
                ratios += b.mean / a.mean
                idle.add(a)
                measuring.add(b)
            }
            val kind = if (control) "control" else "measuring"
            report("idle-$quality", idle.toString())
            report("$kind-$quality", measuring.toString())
            report("ratio-$quality", "%+.1f%% (pairs: %s)".format((measuring.mean / idle.mean - 1) * 100, ratios.joinToString(" ") { "%+.1f%%".format((it - 1) * 100) }))
            if (control) continue
            assertTrue("$quality: readings made", measuring.readings >= 3)
            assertTrue("$quality: underruns, idle $idle, measuring $measuring", measuring.underruns <= idle.underruns + idle.underruns / 20)
            assertTrue("$quality: the mean share, idle $idle, measuring $measuring", measuring.mean <= idle.mean * 1.05)
        }
        NativeCore.pageGone()
        NativeCore.stop()
    }
}
