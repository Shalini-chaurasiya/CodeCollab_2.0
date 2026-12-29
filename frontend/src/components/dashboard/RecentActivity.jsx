import { Activity, Clock } from "lucide-react";

export default function RecentActivity({
    activities = []
}) {

    return (
        <section>

            <div className="mb-5">

                <h2 className="text-xl font-semibold">
                    Recent Activity
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                    Stay updated with your workspace.
                </p>

            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111525] p-6">

                {activities.length > 0 ? (

                    <div className="space-y-5">

                        {activities.map((activity) => (

                            <div
                                key={activity._id}
                                className="flex items-center gap-4"
                            >

                                <div className="rounded-xl bg-violet-500/10 p-3">

                                    <Activity
                                        size={19}
                                        className="text-violet-400"
                                    />

                                </div>

                                <div className="flex-1">

                                    <p className="text-sm font-medium">
                                        {activity.title}
                                    </p>

                                    <p className="mt-1 text-xs text-slate-500">
                                        {activity.description}
                                    </p>

                                </div>

                                <div className="flex items-center gap-2 text-xs text-slate-500">

                                    <Clock size={14} />

                                    {activity.createdAt
                                        ? new Date(
                                            activity.createdAt
                                        ).toLocaleString()
                                        : ""}

                                </div>

                            </div>

                        ))}

                    </div>

                ) : (

                    <div className="py-8 text-center">

                        <Activity
                            size={32}
                            className="mx-auto mb-4 text-slate-600"
                        />

                        <p className="font-medium text-slate-300">
                            No recent activity
                        </p>

                        <p className="mt-2 text-sm text-slate-500">
                            Your workspace activity will appear here.
                        </p>

                    </div>

                )}

            </div>

        </section>
    );
}