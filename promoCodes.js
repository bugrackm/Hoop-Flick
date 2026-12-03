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
        {"hash":"2cf24d535e452b5cf78d1158f79d0c7e7cfad4dad3ca896006b791d2cdfcac8f","reward":{"coins":3000}},
        {"hash":"3abf0f41d047573b4b95e9eb23031600b080a7faa834181c35233982f0d97edf","reward":{"coins":3000}},
        {"hash":"0715f0aa57a4d9804988f3a63b203a4c80414d0a36d4010868f7e9b8cfff7d6b","reward":{"coins":3000}},
        {"hash":"e47bfe5d0ecb505989a8410e793b2ce3aec64ccd8f3a0323458b0feb57d301b7","reward":{"coins":3000}},
        {"hash":"c909f21c08f456547d54f540d3c126dce2da517ada75dec20c5db7228ab91b6d","reward":{"coins":3000}},
        {"hash":"5aff48b9b32dc675251ef3e89687346abf635cdf2deb584eea2ff20e99fc138f","reward":{"coins":3000}},
        {"hash":"30263e576e07802e837810594684e38e81f651c14325f7e796150574a2d89319","reward":{"coins":3000}},
        {"hash":"703b9b0a476580b19750faaf42b8fe1e6dd1bff4b9c23750a405c38fcd3367c0","reward":{"coins":3000}},
        {"hash":"b90d2d54d7046f7a4d931b7152c69d77c67bbcd7091e7c3d33204702ed08f1cc","reward":{"coins":3000}},
        {"hash":"2db81d95d370931be2e8e21671620fba09f450a6063478c0dac1ca44aab61c16","reward":{"coins":3000}},
        {"hash":"a098d826c6c36463bece8e28ce5b8cc418de19a1617717bab705f1e3062497cd","reward":{"coins":3000}},
    ]);
    const api = { ALPHABET, CODE_LENGTH, HASH_PREFIX, normalizeCode, isWellFormed, formatCode, generateCode, hashCode, codes };

    if (typeof module !== "undefined")
        module.exports = api;
    else
        root.HoopFlickPromoCodes = api;
})(globalThis);
