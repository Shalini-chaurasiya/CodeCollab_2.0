import sharp from "sharp";

export async function validSlide(image) {
    if (typeof image !== "string" || image.length > 460000 ||
        !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(image)) return false;
    try {
        const decoder = sharp(Buffer.from(image.split(",")[1],"base64"), {
            limitInputPixels: 8_000_000, failOn:"warning"
        });
        if ((await decoder.metadata()).format !== "jpeg") return false;
        await decoder.resize(32,32).raw().toBuffer();
        return true;
    } catch {
        return false;
    }
}
