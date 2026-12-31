import { discover, execute, endpoint } from "../services/executionService.js";

process.env.EXECUTION_PROVIDER = "judge0";
let stage = "Configuration";
try {
    if (!endpoint()) {
        console.error("Set JUDGE0_URL in backend/.env or the backend process environment. See README.md for authentication options.");
        process.exitCode = 1;
    } else {
        stage = "Language discovery";
        const catalog = await discover();
        console.log("Available languages", Object.keys(catalog).join(", "));
        stage = "C++ submission and polling";
        const result = await execute(
            "cpp",
            "#include <iostream>\nint main(){int n; if(std::cin>>n) std::cout<<n*7;}",
            "6\n",
            "42",
        );
        if (!result.passed) {
            console.error("Expected 42 from the C++ probe. Judge0 status ID", result.statusId);
            process.exitCode = 1;
        } else {
            console.log("Judge0 compiled C++ and returned 42 for input 6.");
        }
    }
} catch (error) {
    console.error(stage + " failed.", error.publicStatus ? error.message : "Check provider connectivity.");
    process.exitCode = 1;
}
