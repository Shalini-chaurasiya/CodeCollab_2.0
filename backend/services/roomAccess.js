// Use the same membership and lecture policy for HTTP files and live documents.
export function roomAccess(roomId, user, write = false) {
    const filter = {
        _id:roomId, blocked:{$ne:user},
        $or:[{host:user},{participants:user}]
    };
    if (write) {
        filter.viewers = {$ne:user};
        filter.$and = [{$or:[{teaching:{$ne:true}},{host:user},{coHosts:user},{writers:user}]}];
    }
    return filter;
}
