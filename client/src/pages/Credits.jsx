import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import Loading from "./Loading";
import { useAppContext } from "../context/AppContext";
import Tilt from "../components/fx/Tilt";
import Reveal from "../components/fx/Reveal";
import { useCountUp } from "../fx/motion";
import moment from "moment";
import { CheckIcon, DiamondIcon } from "../components/fx/Icons";

const ENTRY_LABELS = {
  text: "Text reply",
  image: "Image generation",
  refund: "Refund",
  purchase: "Credit purchase",
};

/* Real movements from the server's credit ledger - nothing is estimated. */
const UsageHistory = ({ entries, loading }) => (
  <section className="mt-14">
    <h2 className="text-lg font-semibold">Recent activity</h2>
    <p className="text-ws-muted mt-1 text-sm">
      Your latest 50 credit movements. Failed generations are refunded
      automatically.
    </p>
    <div className="border-ws-line bg-ws-raised mt-4 overflow-hidden rounded-2xl border shadow-[var(--hl),var(--e1)]">
      {loading ? (
        <div className="space-y-2 p-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="shimmer h-9 rounded-lg" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <p className="text-ws-muted px-5 py-8 text-center text-sm">
          No activity yet. Usage from before this history was added is not
          listed.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-ws-line text-ws-muted border-b text-left text-xs">
                <th className="px-5 py-2.5 font-medium">Activity</th>
                <th className="px-5 py-2.5 font-medium">When</th>
                <th className="px-5 py-2.5 text-right font-medium">Credits</th>
                <th className="px-5 py-2.5 text-right font-medium">Balance</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, i) => (
                <tr key={i} className="border-ws-line border-b last:border-0">
                  <td className="px-5 py-2.5">
                    {ENTRY_LABELS[entry.type] || entry.type}
                  </td>
                  <td
                    className="text-ws-muted px-5 py-2.5 whitespace-nowrap"
                    title={moment(entry.createdAt).format("LLL")}
                  >
                    {moment(entry.createdAt).fromNow()}
                  </td>
                  <td
                    className={`px-5 py-2.5 text-right font-medium tabular-nums ${
                      entry.amount > 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : ""
                    }`}
                  >
                    {entry.amount > 0 ? `+${entry.amount}` : entry.amount}
                  </td>
                  <td className="text-ws-muted px-5 py-2.5 text-right tabular-nums">
                    {entry.balanceAfter ?? "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  </section>
);

const Balance = ({ credits }) => {
  const shown = useCountUp(credits);
  return (
    <span className="tabular-nums" aria-label={`${credits} credits`}>
      {shown}
    </span>
  );
};

const Credits = () => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [purchasingId, setPurchasingId] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const { axios, user, fetchUser } = useAppContext();

  const fetchPlans = async () => {
    try {
      // Route is /api/credit/plan on the server (singular).
      const { data } = await axios.get("/api/credit/plan");
      if (data.success) {
        setPlans(data.plans);
      } else {
        toast.error(data.message || "Failed to fetch plans");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    } finally {
      setLoading(false);
    }
  };

  const purchasePlan = async (planId) => {
    try {
      setPurchasingId(planId);
      const { data } = await axios.post("/api/credit/purchase", { planId });
      if (data.success) {
        window.location.href = data.url;
      } else {
        toast.error(data.message);
        setPurchasingId(null);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
      setPurchasingId(null);
    }
  };

  const fetchHistory = async () => {
    try {
      const { data } = await axios.get("/api/credit/history");
      setHistory(data.entries || []);
    } catch {
      // The plans are still useful without the history.
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
    fetchHistory();
    // The balance shown here comes from the server, not from client maths.
    fetchUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <Loading message="Loading plans..." />;

  return (
    <div className="h-full w-full overflow-y-auto">
      <div className="mx-auto w-full max-w-6xl px-4 pt-16 pb-16 sm:px-6 md:pt-12 lg:px-8">
        <div className="mb-12 flex flex-col items-center text-center">
          <p className="animate-fade-up text-ws-accent text-sm font-medium">
            Credits
          </p>
          <h1
            className="animate-fade-up mt-2 text-3xl font-semibold tracking-tight sm:text-4xl"
            style={{ animationDelay: "60ms" }}
          >
            Credit plans
          </h1>

          {user?.isMaster ? (
            <div
              className="surface animate-fade-up mt-7 inline-flex flex-col items-center gap-1 rounded-2xl px-7 py-5 shadow-[var(--hl),var(--e2)]"
              style={{ animationDelay: "140ms" }}
            >
              <span className="from-brand to-brand-blue rounded-full bg-gradient-to-r px-3 py-0.5 text-[11px] font-medium text-white">
                MASTER ACCOUNT
              </span>
              <p className="mt-1.5 text-lg font-medium">
                You have unlimited credits
              </p>
              <p className="text-ws-muted text-sm">
                Nothing is deducted for messages or images, and no purchase is
                needed.
              </p>
            </div>
          ) : (
            <div
              className="surface animate-fade-up mt-7 flex items-center gap-4 rounded-2xl py-4 pr-7 pl-4 text-left shadow-[var(--hl),var(--e2)]"
              style={{ animationDelay: "140ms" }}
            >
              <span className="from-brand to-brand-blue grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br text-white shadow-[0_12px_24px_-10px_rgba(116,102,247,0.8),inset_0_1px_0_rgba(255,255,255,0.3)]">
                <DiamondIcon size={22} />
              </span>
              <div>
                <p className="text-3xl leading-none font-semibold">
                  <Balance credits={user?.credits ?? 0} />
                  <span className="text-ws-muted ml-1.5 text-base font-normal">
                    credits
                  </span>
                </p>
                <p className="text-ws-muted mt-1 text-sm">
                  Text replies cost 1 credit, images cost 2.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="grid items-stretch gap-6 md:grid-cols-3">
          {plans.map((plan, i) => {
            const featured = plan._id === "pro";
            return (
              <Reveal key={plan._id} delay={i * 90} className="h-full">
                <Tilt
                  max={featured ? 5 : 7}
                  className={`flex h-full flex-col rounded-3xl border p-7 ${
                    featured
                      ? "border-brand/40 bg-ws-raised shadow-[var(--hl),0_0_0_4px_rgba(164,86,247,0.08),var(--e3)] md:-translate-y-3"
                      : "border-ws-line bg-ws-raised shadow-[var(--hl),var(--e2)]"
                  }`}
                >
                  <div className="flex-1">
                    <div
                      className="pop mb-3 flex items-center justify-between"
                      style={{ "--pop": "16px" }}
                    >
                      <h2 className="text-xl font-semibold">{plan.name}</h2>
                      {featured && (
                        <span className="from-brand to-brand-blue rounded-full bg-gradient-to-r px-2.5 py-0.5 text-[11px] font-medium text-white shadow-[0_6px_16px_-6px_rgba(116,102,247,0.9)]">
                          Popular
                        </span>
                      )}
                    </div>

                    <p
                      className="pop text-4xl font-semibold tracking-tight"
                      style={{ "--pop": "24px" }}
                    >
                      ${plan.price}
                      <span className="text-ws-muted text-base font-normal">
                        {" "}
                        / {plan.credits} credits
                      </span>
                    </p>

                    <ul className="mt-6 space-y-2.5 text-sm">
                      {plan.features.map((feature, index) => (
                        <li key={index} className="flex items-start gap-2.5">
                          <span className="bg-ws-accent-soft text-ws-accent mt-0.5 grid h-4.5 w-4.5 shrink-0 place-items-center rounded-full">
                            <CheckIcon size={11} strokeWidth={2.6} />
                          </span>
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => purchasePlan(plan._id)}
                    disabled={purchasingId !== null || user?.isMaster}
                    data-state={purchasingId === plan._id ? "loading" : "idle"}
                    className={`btn pop mt-8 h-11 w-full text-sm ${featured ? "btn-primary" : "btn-secondary"}`}
                    style={{ "--pop": "20px" }}
                  >
                    {user?.isMaster ? (
                      "Not needed"
                    ) : purchasingId === plan._id ? (
                      <>
                        <span className="spinner" aria-hidden="true" />
                        Processing...
                      </>
                    ) : (
                      "Buy Now"
                    )}
                  </button>
                </Tilt>
              </Reveal>
            );
          })}
        </div>

        <p className="text-ws-muted mt-10 text-center text-xs">
          Payments are handled by Stripe Checkout. Credits are added to your
          account once the payment is confirmed.
        </p>

        {!user?.isMaster && (
          <UsageHistory entries={history} loading={historyLoading} />
        )}
      </div>
    </div>
  );
};

export default Credits;
