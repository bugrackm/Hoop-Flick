import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import promoCodes from "../promoCodes.js";

function readCatalogIds(game_source, name)
{
    let block;
    let match;
    let ids;

    block = game_source.match(new RegExp("^  const " + name + " = (?:Object.freeze\\()?\\{\\n([\\s\\S]*?)^  \\}\\)?;", "m"));
    if (!block)
        throw new Error("Cannot find " + name + " in game.js.");
    ids = new Set();
    for (match of block[1].matchAll(/^    (\w+): /gm))
        ids.add(match[1]);
    return (ids);
}

function positiveInteger(value, flag)
{
    let number;

    number = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(number) || number <= 0)
        throw new Error(flag + " requires a positive safe integer.");
    return (number);
}

export function parseArgs(args, game_source)
{
    let ball_ids;
    let challenge_ids;
    let theme_ids;
    let count;
    let reward;
    let index;
    let flag;
    let value;

    ball_ids = readCatalogIds(game_source, "BALL_SKINS");
    challenge_ids = readCatalogIds(game_source, "BALL_CHALLENGES");
    theme_ids = readCatalogIds(game_source, "THEMES");
    reward = { coins: 0 };
    for (index = 0; index < args.length; index += 2)
    {
        flag = args[index];
        value = args[index + 1];
        if (!value || value.startsWith("--"))
            throw new Error(flag + " requires a value.");
        if (flag === "--count")
            count = positiveInteger(value, flag);
        else if (flag === "--coins")
            reward.coins = positiveInteger(value, flag);
        else if (flag === "--ball" && ball_ids.has(value) && !challenge_ids.has(value))
        {
            reward.ballSkins ??= [];
            if (!reward.ballSkins.includes(value))
                reward.ballSkins.push(value);
        }
        else if (flag === "--theme" && theme_ids.has(value))
        {
            reward.themes ??= [];
            if (!reward.themes.includes(value))
                reward.themes.push(value);
        }
        else
            throw new Error("Unknown option or reward ID for " + flag + ".");
    }
    if (count === undefined)
        throw new Error("--count is required.");
    if (!reward.coins && !reward.ballSkins && !reward.themes)
        throw new Error("At least one reward is required.");
    return ({ count, reward });
}

export function rewriteFiles(promo_source, html_source, options, random_bytes = randomBytes)
{
    const registry_pattern = /^(    const codes = Object\.freeze\(\[\n)([\s\S]*?)(^    \]\);)/m;
    const token_pattern = /(src="promoCodes\.js\?v=release-)[a-f0-9]{12}(")/;
    let registry;
    let existing_entries;
    let hashes;
    let match;
    let entries;
    let printed_codes;
    let attempt;
    let code;
    let hash;
    let promo;
    let token;
    let html;

    registry = promo_source.match(registry_pattern);
    if (!registry || !token_pattern.test(html_source))
        throw new Error("Cannot find the promo code registry or its release token.");
    existing_entries = registry[2].trimEnd();
    if (existing_entries && !existing_entries.endsWith(","))
        existing_entries += ",";
    if (existing_entries)
        existing_entries += "\n";
    hashes = new Set();
    for (match of registry[2].matchAll(/(?:"hash"|\bhash)\s*:\s*"([a-f0-9]{64})"/g))
        hashes.add(match[1]);
    entries = "";
    printed_codes = [];
    attempt = 0;
    while (printed_codes.length < options.count)
    {
        code = promoCodes.generateCode(random_bytes);
        hash = createHash("sha256").update(promoCodes.HASH_PREFIX + code).digest("hex");
        if (hashes.has(hash))
        {
            attempt += 1;
            if (attempt >= 100)
                throw new Error("Could not generate a unique promo code.");
            continue;
        }
        attempt = 0;
        hashes.add(hash);
        entries += "        " + JSON.stringify({ hash, reward: options.reward }) + ",\n";
        printed_codes.push(promoCodes.formatCode(code));
    }
    promo = promo_source.replace(registry_pattern, (_match, start, _existing, end) =>
        start + existing_entries + entries + end);
    token = createHash("sha256").update(promo).digest("hex").slice(0, 12);
    html = html_source.replace(token_pattern, (_match, start, end) => start + token + end);
    return ({ promo, html, printedCodes: printed_codes });
}

function main(args)
{
    let root;
    let promo_path;
    let html_path;
    let promo_source;
    let options;
    let rewritten;
    let code;

    root = new URL("../", import.meta.url);
    promo_path = new URL("promoCodes.js", root);
    html_path = new URL("index.html", root);
    promo_source = readFileSync(promo_path, "utf8");
    options = parseArgs(args, readFileSync(new URL("game.js", root), "utf8"));
    rewritten = rewriteFiles(promo_source, readFileSync(html_path, "utf8"), options);
    writeFileSync(promo_path, rewritten.promo);
    try
    {
        writeFileSync(html_path, rewritten.html);
    }
    catch (error)
    {
        writeFileSync(promo_path, promo_source);
        throw error;
    }
    for (code of rewritten.printedCodes)
        process.stdout.write(code + "\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
{
    try
    {
        main(process.argv.slice(2));
    }
    catch (error)
    {
        process.stderr.write(error.message + "\n");
        process.exitCode = 1;
    }
}
