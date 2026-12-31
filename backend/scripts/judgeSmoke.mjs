// Explicit provider smoke test. Keep outside the offline tests glob.
import test from "node:test";
import assert from "node:assert/strict";
import { execute } from "../services/executionService.js";

const samples = {
    c: '#include <stdio.h>\nint main(void){puts("42");return 0;}',
    cpp: "#include <iostream>\nint main(){std::cout << 42;return 0;}",
    java: "public class Main { public static void main(String[] args){ System.out.println(42); } }",
    python: "print(42)",
    javascript: "console.log(42)",
};
for (const [language, source] of Object.entries(samples)) {
    test("live " + (process.env.EXECUTION_PROVIDER || "judge0") + " " + language, async () => {
        const result = await execute(language, source, "", "42");
        assert.equal(result.passed, true, "The provider did not produce the expected output");
    });
}
test("live stdin cases", async () => {
    for (const [input, expected] of [
        ["6", "42"],
        ["3", "21"],
    ]) {
        const result = await execute("python", "print(int(input())*7)", input + "\n", expected);
        assert.equal(result.passed, true);
    }
});
test("live compiler diagnostic", async () => {
    const result = await execute("cpp", "int main( {");
    assert.equal(result.statusId, 6);
    assert.ok(result.compileOutput);
});
test("live runtime failure", async () => {
    const result = await execute("python", "raise ValueError('test')");
    assert.ok(result.statusId >= 7 && result.statusId <= 12);
});
test("live CPU limit", { skip: process.env.EXECUTION_PROVIDER === "wandbox" }, async () => {
    const result = await execute("python", "while True: pass");
    assert.equal(result.statusId, 5);
});
