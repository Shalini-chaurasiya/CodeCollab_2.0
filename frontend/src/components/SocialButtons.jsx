import GoogleButton from "./GoogleButton.jsx";
import GithubButton from "./GithubButton.jsx";

export default function SocialButtons() {

    return (
        <div className="grid grid-cols-2 gap-4">

            <GoogleButton />

            <GithubButton />

        </div>
    );
}