import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import promoCodes from "../promoCodes.js";
import { parseArgs, rewriteFiles } from "../tools/promo-codes.mjs";
import { loadGame } from "./helpers/game-harness.mjs";

// Fixtures start from an empty registry so the real codes in promoCodes.js never change these tests.
const promo_source = emptyRegistry(readFileSync(new URL("../promoCodes.js", import.meta.url), "utf8"));
const html_source = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const game_source = readFileSync(new URL("../game.js", import.meta.url), "utf8");

function emptyRegistry(source)
{
    let registry_pattern;
    let result;

    registry_pattern = /^(    const codes = Object\.freeze\(\[\n)[\s\S]*?(^    \]\);)/m;
    result = source.replace(registry_pattern, "$1$2");
    assert.notEqual(result.match(registry_pattern), null);
    return (result);
}

function seededBytes(seed)
{
    let state;

    state = seed;
    return (function randomBytes(length)
    {
        let bytes;
        let index;

        bytes = new Uint8Array(length);
        for (index = 0; index < length; index += 1)
        {
            state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
            bytes[index] = state >>> 24;
        }
        return (bytes);
    });
}

test("promo codes normalize, format and reject excluded characters and short inputs", () =>
{
    let code;
    let groups;
    let excluded;

    code = promoCodes.ALPHABET.slice(0, promoCodes.CODE_LENGTH);
    groups = [code.slice(0, 4), code.slice(4, 8), code.slice(8)];
    assert.equal(promoCodes.formatCode(code), groups.join("-"));
    assert.equal(promoCodes.normalizeCode(" " + groups.join(" - ").toLowerCase() + " "), code);
    assert.equal(promoCodes.isWellFormed(code), true);
    assert.equal(promoCodes.isWellFormed(code.slice(1)), false);
    for (excluded of "IO01")
        assert.equal(promoCodes.isWellFormed(excluded + code.slice(1)), false);
});

test("seeded promo code generation maps bytes to a fixed sequence in the alphabet", () =>
{
    let code;
    let expected;
    let index;

    code = promoCodes.generateCode(seededBytes(42));
    expected = "";
    for (index of [0, 22, 19, 24, 0, 6, 18, 30, 31, 30, 26, 31])
        expected += promoCodes.ALPHABET[index];
    assert.equal(code, expected);
    assert.equal(promoCodes.isWellFormed(code), true);
});

test("the generator appends unique hashes and refreshes the release token without writing plaintext", () =>
{
    let options;
    let first;
    let second;
    let token;

    options = parseArgs(["--count", "1", "--coins", "500", "--ball", "neon", "--theme", "sunset"], game_source);
    first = rewriteFiles(promo_source, html_source, options, seededBytes(42));
    second = rewriteFiles(first.promo, first.html, options, seededBytes(42));
    assert.notEqual(second.printedCodes[0], first.printedCodes[0]);
    assert.equal(second.promo.match(/"hash":/g).length, 2);
    assert.ok(second.promo.includes(JSON.stringify({ coins: 500, ballSkins: ["neon"], themes: ["sunset"] })));
    assert.ok(!second.promo.includes(first.printedCodes[0]));
    assert.ok(!second.promo.includes(promoCodes.normalizeCode(second.printedCodes[0])));
    assert.ok(!second.html.includes(second.printedCodes[0]));
    token = createHash("sha256").update(second.promo).digest("hex").slice(0, 12);
    assert.ok(second.html.includes("promoCodes.js?v=release-" + token));
});

test("the generator rejects challenge balls, unknown IDs, invalid coins and missing rewards", () =>
{
    let id;
    let coins;

    for (id of ["crystal", "phoenix", "dragon", "storm", "disco", "galaxy", "unknown", "constructor"])
        assert.throws(() => parseArgs(["--count", "1", "--ball", id], game_source), /reward ID/);
    assert.throws(() => parseArgs(["--count", "1", "--theme", "unknown"], game_source), /reward ID/);
    for (coins of ["0", "-1", "1.5", "1e3", "9007199254740992"])
        assert.throws(() => parseArgs(["--count", "1", "--coins", coins], game_source), /positive safe integer/);
    assert.throws(() => parseArgs(["--count", "1"], game_source), /At least one reward/);
    assert.deepEqual(parseArgs(["--count", "1", "--ball", "neon"], game_source), {
        count: 1, reward: { coins: 0, ballSkins: ["neon"] }
    });
});

function setupRedemption(reward = { coins: 500 }, harness_options = {})
{
    let rewritten;
    let hash;
    let input;
    let storage;
    let game;

    rewritten = rewriteFiles(promo_source, html_source, { count: 1, reward }, seededBytes(42));
    hash = rewritten.promo.match(/"hash":"([a-f0-9]{64})"/)[1];
    input = rewritten.printedCodes[0].toLowerCase();
    storage = new Map();
    game = loadGame({ promoSource: rewritten.promo, storage, now: 1800000000000, ...harness_options });
    game.evaluate("gameBooted = true; persistenceReady = true; muted = true");
    return ({ ...game, hash, input, storage });
}

function redeem(game, input = game.input)
{
    return (game.evaluate("redeemPromoCode(" + JSON.stringify(input) + ")"));
}

function applySavedPromoState(game)
{
    return (game.evaluate(`(() => {
        const record = readLocalSaveRecord();
        const migrated = migrateSaveData(record.save, true);
        applyMigratedSave(migrated);
        return migrated.needsMigration;
    })()`));
}

test("browser hashing matches the generator and redemption persists once through a reload", async () =>
{
    let game;
    let result;
    let saved;
    let reloaded;

    game = setupRedemption();
    assert.equal(await game.evaluate("HoopFlickPromoCodes.hashCode(HoopFlickPromoCodes.normalizeCode("
        + JSON.stringify(game.input) + "))"), game.hash);
    result = await redeem(game);
    assert.equal(result.status, "ok");
    assert.equal(result.reward.coins, 500);
    assert.equal(game.evaluate("coins"), 500);
    assert.equal(game.evaluate("JSON.stringify(makeSaveObject().redeemedPromoCodes)"), JSON.stringify([game.hash]));
    await game.evaluate("drainSaveQueue()");
    saved = JSON.parse(game.storage.get("hoop-flick-save-v4"));
    assert.deepEqual(saved.redeemedPromoCodes, [game.hash]);
    assert.equal((await redeem(game)).status, "used");
    assert.equal(game.evaluate("coins"), 500);
    reloaded = setupRedemption(undefined, { storage: game.storage });
    applySavedPromoState(reloaded);
    assert.equal((await redeem(reloaded)).status, "used");
    assert.equal(reloaded.evaluate("coins"), 500);
});

test("redemption rejects unknown or malformed codes and handles unavailable hashing and boot", async () =>
{
    let game;
    let unknown;
    let no_crypto;
    let broken_crypto;

    game = setupRedemption();
    unknown = promoCodes.generateCode(seededBytes(43));
    assert.equal((await redeem(game, unknown)).status, "invalid");
    assert.equal((await redeem(game, "short")).status, "invalid");
    assert.equal(game.evaluate("coins"), 0);
    no_crypto = setupRedemption(undefined, { crypto: {} });
    assert.equal((await redeem(no_crypto)).status, "unavailable");
    broken_crypto = setupRedemption(undefined, { crypto: { subtle: { digest: () => Promise.reject(new Error()) } } });
    assert.equal((await redeem(broken_crypto)).status, "unavailable");
    assert.equal(broken_crypto.evaluate("promoRedemptionInFlight"), false);
    game.evaluate("gameBooted = false");
    assert.equal((await redeem(game)).status, "unavailable");
});

test("concurrent redemption grants coins once and caps the balance", async () =>
{
    let game;
    let first;
    let second;
    let result;

    game = setupRedemption();
    game.evaluate("coins = Number.MAX_SAFE_INTEGER - 1");
    first = redeem(game);
    second = redeem(game);
    assert.equal((await second).status, "busy");
    result = await first;
    assert.equal(result.status, "ok");
    assert.equal(result.reward.coins, 1);
    assert.equal(game.evaluate("coins"), Number.MAX_SAFE_INTEGER);
    assert.equal(game.evaluate("redeemedPromoCodes.length"), 1);
});

test("cosmetic rewards unlock collections and ignore unknown or already-owned IDs", async () =>
{
    let game;
    let result;

    game = setupRedemption({
        coins: 0,
        ballSkins: ["neon", "gold", "zebra", "sun", "classic", "unknown", "constructor"],
        themes: ["neon", "sunset", "rooftop", "minimal", "unknown", "gym", "neon"]
    });
    result = await redeem(game);
    assert.equal(result.status, "ok");
    assert.deepEqual(Array.from(result.reward.ballSkins), ["neon", "gold", "zebra", "sun"]);
    assert.deepEqual(Array.from(result.reward.themes), ["neon", "sunset", "rooftop", "minimal"]);
    assert.equal(game.evaluate("ownedBallSkins.size"), 5);
    assert.equal(game.evaluate("ownedThemes.size"), 5);
    assert.equal(game.evaluate('achievementState.unlockedIds.includes("ball_collection_5")'), true);
    assert.equal(game.evaluate('achievementState.unlockedIds.includes("theme_collection_all")'), false);
});

test("granting every registered non-default theme unlocks Every Court", async () =>
{
    let ids;
    let game;
    let result;

    ids = Array.from(loadGame().evaluate("Object.keys(THEMES)"));
    ids.splice(ids.indexOf("gym"), 1);
    game = setupRedemption({ coins: 0, themes: ids });
    result = await redeem(game);
    assert.equal(result.status, "ok");
    assert.deepEqual(Array.from(result.reward.themes), ids);
    assert.equal(game.evaluate("ownedThemes.size"), ids.length + 1);
    assert.equal(game.evaluate("ACHIEVEMENT_BY_ID.theme_collection_all.target"), ids.length + 1);
    assert.equal(game.evaluate('achievementState.unlockedIds.includes("theme_collection_all")'), true);
});

test("v6 saves accept a missing promo field and normalize hashes in insertion order", () =>
{
    let game;
    let save;
    let old_game;
    let first;
    let second;

    game = setupRedemption();
    save = JSON.parse(game.evaluate("JSON.stringify(makeSaveObject())"));
    assert.equal(save.version, 6);
    delete save.redeemedPromoCodes;
    save.coins = 75;
    old_game = loadGame({ storage: new Map([["hoop-flick-save-v4", JSON.stringify(save)]]) });
    assert.equal(applySavedPromoState(old_game), false);
    assert.equal(old_game.evaluate("coins"), 75);
    assert.equal(old_game.evaluate("JSON.stringify(redeemedPromoCodes)"), "[]");
    first = "f".repeat(64);
    second = "a".repeat(64);
    assert.equal(game.evaluate('JSON.stringify(normalizeRedeemedPromoCodes("broken"))'), "[]");
    assert.equal(game.evaluate("JSON.stringify(normalizeRedeemedPromoCodes("
        + JSON.stringify([first, "bad", second.toUpperCase(), first, second, 5]) + "))"),
        JSON.stringify([first, second]));
});

function submitFromSettings(game, input)
{
    return (game.evaluate("promoCodeInput.value = " + JSON.stringify(input)
        + "; submitPromoForm({ preventDefault: () => {} })"));
}

test("the settings form shows localized rewards and errors and clears after success", async () =>
{
    let game;
    let pending;

    game = setupRedemption({ coins: 500, ballSkins: ["gold"], themes: ["sunset"] });
    game.evaluate('language = "tr"; openMenuPanel("settings"); togglePromoForm()');
    await submitFromSettings(game, "short");
    assert.equal(game.evaluate("promoCodeStatus.textContent"), "Kod geçersiz");
    assert.equal(game.evaluate("promoCodeInput.value"), "short");
    pending = submitFromSettings(game, game.input);
    assert.equal(game.evaluate("promoCodeSubmit.disabled"), true);
    await pending;
    assert.equal(game.evaluate("promoCodeSubmit.disabled"), false);
    assert.equal(game.evaluate("promoCodeInput.value"), "");
    assert.equal(game.evaluate("promoCodeStatus.textContent"),
        game.evaluate('`+500 coin · ${t(BALL_SKINS.gold.nameKey)} · ${t(THEMES.sunset.nameKey)}`'));
    game.evaluate("toggleLanguage()");
    assert.equal(game.evaluate('t("promoCode")'), "Promo Code");
    assert.equal(game.evaluate("promoCodeForm.hidden"), true);
    assert.equal(game.evaluate("promoCodeStatus.textContent"), "");
    game.evaluate("togglePromoForm()");
    await submitFromSettings(game, game.input);
    assert.equal(game.evaluate("promoCodeStatus.textContent"), "This code was already used");
});

test("leaving and reopening pause settings clears the form during an in-flight redemption", async () =>
{
    let game;
    let pending;

    game = setupRedemption();
    game.evaluate('userPaused = true; state = "paused"; openPauseSettings(); togglePromoForm()');
    pending = submitFromSettings(game, game.input);
    game.evaluate("closeSettings(); openPauseSettings(); togglePromoForm()");
    assert.equal(game.evaluate("promoCodeSubmit.disabled"), true);
    assert.equal(game.evaluate("promoCodeInput.value"), "");
    await pending;
    assert.equal(game.evaluate("promoCodeSubmit.disabled"), false);
    assert.equal(game.evaluate("promoCodeStatus.textContent"), "");
    assert.equal(game.evaluate("coins"), 500);
});

test("the settings form reports unavailable hashing and language changes clear pending status", async () =>
{
    let game;
    let pending;

    game = setupRedemption(undefined, { crypto: null });
    game.evaluate('language = "en"; openMenuPanel("settings"); togglePromoForm()');
    await submitFromSettings(game, game.input);
    assert.equal(game.evaluate("promoCodeStatus.textContent"), "Codes are not available on this device");
    pending = submitFromSettings(game, game.input);
    game.evaluate("toggleLanguage()");
    await pending;
    assert.equal(game.evaluate("promoCodeForm.hidden"), true);
    assert.equal(game.evaluate("promoCodeSubmit.disabled"), false);
    assert.equal(game.evaluate("promoCodeStatus.textContent"), "");
    game.evaluate("togglePromoForm()");
    await submitFromSettings(game, game.input);
    assert.equal(game.evaluate("promoCodeStatus.textContent"), "Bu cihazda kod kullanılamıyor");
});
