import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { startTutorSession } from "../../services/tutorService";
import { assets } from "../../assets/assets";
import { PlusIcon } from "@heroicons/react/24/outline";

const TIME_OPTIONS = [
  { value: 15, label: "15 min" },
  { value: 30, label: "30 min" },
  { value: 45, label: "45 min" },
  { value: 60, label: "1 hour" },
  { value: 90, label: "1.5 hr" },
  { value: 120, label: "2 hour" },
];

const TutorSetup = () => {
  const navigate = useNavigate();
  const [weakTopics, setWeakTopics] = useState("");
  const [availableMinutes, setAvailableMinutes] = useState(30);
  const [loading, setLoading] = useState(false);

  const handleStartSession = async () => {
    const topics = weakTopics
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    if (topics.length === 0) {
      toast.error("Please enter at least one topic");
      return;
    }

    if (topics.length > 10) {
      toast.error("Maximum 10 topics allowed");
      return;
    }

    try {
      setLoading(true);
      const response = await startTutorSession(topics, availableMinutes);

      if (response.session?.id) {
        toast.success("Session started!");
        navigate(`/tutor/${response.session.id}`);
      }
    } catch (error) {
      console.error("Failed to start session:", error);
      toast.error(error.response?.data?.message || "Failed to start session");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden">
      <div
        className="w-full h-full bg-cover bg-center"
        style={{ backgroundImage: `url(${assets.dashboardbg})` }}
      >
        <div className="flex h-full">
          {/* Sidebar - Fixed left navigation */}
          <div className="w-64 backdrop-blur-sm">
            <div className="h-full flex flex-col p-6">
              {/* Header */}
              <div className="flex items-center gap-2 mb-8">
                <img className="w-6 h-6" src={assets.logo} alt="Logo" />
                <h1 className="text-3xl font-bold">Tutor</h1>
              </div>

              {/* Navigation */}
              <nav className="flex-1">
                <button
                  onClick={() => navigate("/dashboard")}
                  className="flex items-center gap-2 w-full p-4 text-left text-sm font-bold tracking-wide rounded-xl transition-colors mb-2 hover:bg-primary/20"
                >
                  <span className="text-xl">🏠</span>
                  <span className="flex-1">Dashboard</span>
                </button>
                <div className="flex items-center gap-2 w-full p-4 text-left text-sm font-bold tracking-wide rounded-xl transition-colors mb-2 bg-primary text-white">
                  <span className="text-xl">📚</span>
                  <span className="flex-1">Tutor Mode</span>
                </div>
              </nav>

              {/* Info Card */}
              <div className="p-4 bg-primary/10 rounded-xl">
                <h4 className="font-semibold text-primary text-sm mb-2">How it works</h4>
                <div className="space-y-2 text-xs text-gray-600">
                  <div className="flex items-center gap-2">
                    <span>📚</span>
                    <span>Adaptive teaching</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>❓</span>
                    <span>Test knowledge</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>📊</span>
                    <span>Track progress</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content Area - Glassmorphism rounded panel */}
          <div className="flex-1 p-5">
            <div className="backdrop-blur-sm bg-base-white/95 p-7 h-full rounded-xl shadow-sm flex flex-col">
              {/* Welcome Header */}
              <div className="flex items-center gap-4 mb-8">
                <div
                  className="w-16 h-16 rounded-xl bg-cover bg-center flex items-center justify-center text-4xl shadow-md"
                  style={{ backgroundImage: `url(${assets.WelcomeCard})` }}
                >
                  📚
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-gray-800">Tutor Mode</h1>
                  <p className="text-gray-500">Learn smart, not hard</p>
                </div>
              </div>

              {/* Setup Form */}
              <div className="flex-1 overflow-y-auto">
                <div className="max-w-2xl mx-auto">
                  <h2 className="text-xl font-bold mb-6 text-gray-800">
                    Start a Study Session
                  </h2>

                  <div className="space-y-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Topics you want to improve
                      </label>
                      <textarea
                        className="w-full px-4 py-4 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all resize-none"
                        placeholder="Enter topics separated by commas (e.g., Arrays, Linked Lists, Dynamic Programming)"
                        value={weakTopics}
                        onChange={(e) => setWeakTopics(e.target.value)}
                        rows={4}
                      />
                      <p className="text-xs text-gray-500 mt-2">
                        Separate multiple topics with commas
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-3">
                        Available study time
                      </label>
                      <div className="flex flex-wrap gap-3">
                        {TIME_OPTIONS.map((option) => (
                          <button
                            key={option.value}
                            className={`px-5 py-3 rounded-xl text-sm font-medium transition-all ${
                              availableMinutes === option.value
                                ? "bg-gradient-to-r from-primary to-primary/80 text-white shadow-md"
                                : "bg-gray-100 text-gray-600 hover:bg-primary/20 hover:text-primary"
                            }`}
                            onClick={() => setAvailableMinutes(option.value)}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-4">
                      <button
                        className="w-full px-8 py-4 bg-gradient-to-r from-primary to-primary/80 text-white rounded-xl font-medium hover:from-primary-hover hover:to-primary/80 transition-all shadow-lg shadow-primary/30 hover:shadow-xl hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center gap-2"
                        onClick={handleStartSession}
                        disabled={loading || !weakTopics.trim()}
                      >
                        {loading ? (
                          <span className="loading loading-spinner loading-sm"></span>
                        ) : (
                          <>
                            <PlusIcon className="w-5 h-5" />
                            Start Session
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TutorSetup;