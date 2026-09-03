import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import Loading from "./Loading";
import { useAppContext } from "../context/AppContext";

const Credits = () => {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [purchasingId, setPurchasingId] = useState(null);
  const { axios, token, user } = useAppContext();

  const fetchPlans = async () => {
    try {
      // Route is /api/credit/plan on the server (singular).
      const { data } = await axios.get("/api/credit/plan", {
        headers: { Authorization: token },
      });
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
      const { data } = await axios.post(
        "/api/credit/purchase",
        { planId },
        { headers: { Authorization: token } },
      );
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

  useEffect(() => {
    fetchPlans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <Loading message="Loading plans..." />;

  return (
    <div className="mx-auto h-screen w-full max-w-7xl overflow-y-auto px-4 py-12 max-md:pt-16 sm:px-6 lg:px-8">
      <div className="mb-10 text-center">
        <h2 className="text-3xl font-semibold text-gray-800 dark:text-white">
          Credit Plans
        </h2>
        {user?.isMaster ? (
          <div className="mx-auto mt-4 inline-flex flex-col items-center gap-1 rounded-xl border border-purple-400 bg-purple-50 px-6 py-4 dark:border-purple-500 dark:bg-purple-900/40">
            <span className="rounded-full bg-gradient-to-r from-[#A456F7] to-[#3D81F6] px-3 py-0.5 text-[11px] font-medium text-white">
              MASTER ACCOUNT
            </span>
            <p className="mt-1 text-lg font-medium text-gray-800 dark:text-white">
              You have unlimited credits
            </p>
            <p className="text-sm text-gray-500 dark:text-purple-200/70">
              Nothing is deducted for messages or images, and no purchase is
              needed.
            </p>
          </div>
        ) : (
          <p className="mt-2 text-sm text-gray-500 dark:text-purple-200/70">
            You currently have{" "}
            <span className="font-medium text-purple-600 dark:text-purple-300">
              {user?.credits ?? 0} credits
            </span>
            . Text replies cost 1 credit, images cost 2.
          </p>
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-8">
        {plans.map((plan) => (
          <div
            key={plan._id}
            className={`flex min-w-[300px] flex-col rounded-xl border p-6 shadow-sm transition-shadow hover:shadow-lg ${
              plan._id === "pro"
                ? "border-purple-400 bg-purple-50 dark:border-purple-500 dark:bg-purple-900/40"
                : "border-gray-200 bg-white dark:border-purple-800 dark:bg-transparent"
            }`}
          >
            <div className="flex-1">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
                  {plan.name}
                </h3>
                {plan._id === "pro" && (
                  <span className="rounded-full bg-purple-600 px-2.5 py-0.5 text-[11px] font-medium text-white">
                    Popular
                  </span>
                )}
              </div>

              <p className="text-2xl font-semibold text-gray-900 dark:text-white">
                ${plan.price}
                <span className="text-base font-normal text-gray-600 dark:text-purple-200">
                  {" "}
                  / {plan.credits} credits
                </span>
              </p>

              <ul className="mt-4 list-inside list-disc space-y-1 text-sm text-gray-700 dark:text-purple-200">
                {plan.features.map((feature, index) => (
                  <li key={index}>{feature}</li>
                ))}
              </ul>
            </div>

            <button
              onClick={() => purchasePlan(plan._id)}
              disabled={purchasingId !== null || user?.isMaster}
              className="mt-6 cursor-pointer rounded-lg bg-purple-600 py-2 font-medium text-white transition-colors hover:bg-purple-700 active:bg-purple-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {user?.isMaster
                ? "Not needed"
                : purchasingId === plan._id
                  ? "Processing..."
                  : "Buy Now"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Credits;
