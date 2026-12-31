import User from "../models/User.js";

// The application has one write primary. Keep owner creation and transfer out
// of the gap between the final ownership check and deleting an account.
let mutations = 0;
let deleting = false;
export const ownershipWrite =
    (handler, exclusive = false) =>
    async (req, res, next) => {
        if (deleting || (exclusive && mutations))
            return res
                .status(409)
                .json({ message: "Ownership changes in progress. Retry shortly." });
        mutations++;
        if (exclusive) deleting = true;
        try {
            if (!(await User.exists({ _id: req.user._id }))) return res.sendStatus(401);
            return await handler(req, res, next);
        } finally {
            mutations--;
            if (exclusive) deleting = false;
        }
    };
