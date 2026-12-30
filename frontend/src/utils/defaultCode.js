const defaultCode = {

    javascript: `console.log("Hello, CodeCollab!");
`,

    typescript: `const message: string = "Hello, CodeCollab!";

console.log(message);
`,

    python: `print("Hello, CodeCollab!")
`,

    cpp: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello, CodeCollab!" << endl;
    return 0;
}
`,

    c: `#include <stdio.h>

int main() {
    printf("Hello, CodeCollab!\\n");
    return 0;
}
`,

    java: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, CodeCollab!");
    }
}
`,

    go: `package main

import "fmt"

func main() {
    fmt.Println("Hello, CodeCollab!")
}
`,

    rust: `fn main() {
    println!("Hello, CodeCollab!");
}
`,

};

export default defaultCode;