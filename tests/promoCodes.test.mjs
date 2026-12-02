import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import promoCodes from "../promoCodes.js";
import { parseArgs, rewriteFiles } from "../tools/promo-codes.mjs";

const promo_source = readFileSync(new URL("../promoCodes.js", import.meta.url), "utf8");
const html_source = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const game_source = readFileSync(new URL("../game.js", import.meta.url), "utf8");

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
