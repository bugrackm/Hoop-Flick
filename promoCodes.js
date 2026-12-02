(function (root)
{
    const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const CODE_LENGTH = 12;
    const HASH_PREFIX = "hoop-flick-promo:";

    function normalizeCode(input)
    {
        return (String(input).toUpperCase().replace(/[^A-Z0-9]/g, ""));
    }

    function isWellFormed(code)
    {
        let index;

        if (typeof code !== "string" || code.length !== CODE_LENGTH)
            return (false);
        for (index = 0; index < code.length; index += 1)
        {
            if (!ALPHABET.includes(code[index]))
                return (false);
        }
        return (true);
    }

    function formatCode(code)
    {
        return (code.slice(0, 4) + "-" + code.slice(4, 8) + "-" + code.slice(8));
    }

    function generateCode(random_bytes)
    {
        let bytes;
        let code;
        let index;

        bytes = random_bytes(CODE_LENGTH);
        code = "";
        for (index = 0; index < CODE_LENGTH; index += 1)
            code += ALPHABET[bytes[index] & 31];
        return (code);
    }

    async function hashCode(code)
    {
        let bytes;
        let digest;
        let hash;
        let byte;

        if (!root.crypto?.subtle)
            return (null);
        bytes = new TextEncoder().encode(HASH_PREFIX + code);
        digest = new Uint8Array(await root.crypto.subtle.digest("SHA-256", bytes));
        hash = "";
        for (byte of digest)
            hash += byte.toString(16).padStart(2, "0");
        return (hash);
    }

    const codes = Object.freeze([
    ]);
    const api = { ALPHABET, CODE_LENGTH, HASH_PREFIX, normalizeCode, isWellFormed, formatCode, generateCode, hashCode, codes };

    if (typeof module !== "undefined")
        module.exports = api;
    else
        root.HoopFlickPromoCodes = api;
})(globalThis);
