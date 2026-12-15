import { findToken, readCookie } from "../src/utils/authToken.js";

describe("readCookie", () => {
    it.each([
        ["the only cookie", "token=abc", "abc"],
        ["one of several cookies", "theme=dark; token=abc; lang=he", "abc"],
        ["a URL-encoded value", "token=a%20b", "a b"],
        ["a value that is not valid URL encoding", "token=%E0%A4%A", "%E0%A4%A"],
    ])("reads %s", (_label, header, expected) => {
        expect(readCookie(header, "token")).toBe(expected);
    });

    it.each([
        ["no header", undefined],
        ["a header without that cookie", "theme=dark"],
        ["a cookie whose name only ends with the name", "xtoken=abc"],
        ["a part without =", "token"],
    ])("returns undefined for %s", (_label, header) => {
        expect(readCookie(header, "token")).toBeUndefined();
    });
});

describe("findToken", () => {
    it("takes the token from a Bearer header", () => {
        expect(findToken("Bearer abc", undefined)).toEqual({ token: "abc" });
    });

    it("prefers the Authorization header over the cookie", () => {
        expect(findToken("Bearer from-header", "token=from-cookie")).toEqual({ token: "from-header" });
    });

    it("falls back to the login cookie", () => {
        expect(findToken(undefined, "token=from-cookie")).toEqual({ token: "from-cookie" });
    });

    it("says the token is missing when there is neither", () => {
        expect(findToken(undefined, "theme=dark")).toEqual({ error: "missing" });
    });

    it.each([["Basic abc"], ["Bearer"], ["abc"]])("says %p is malformed, even with a cookie", (header) => {
        expect(findToken(header, "token=from-cookie")).toEqual({ error: "malformed" });
    });
});
