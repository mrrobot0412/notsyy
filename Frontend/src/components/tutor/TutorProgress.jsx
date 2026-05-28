import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { getUserTutorSessions } from "../../services/tutorService";
import { assets } from "../../assets/assets";

const TutorProgress = () => {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSessions();
  }, []);

  const loadSessions = async () => {
    try {
      setLoading(true);
      const response = await getUserTutorSessions();
      setSessions(response.sessions || []);
    } catch (error) {
      console.error("Failed to load sessions:", error);
      toast.error("Failed to load sessions");
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return "N/A";
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <div className="h-screen w-screen overflow-hidden">
        <div
          className="w-full h-full bg-cover bg-center"
          style={{ backgroundImage: `url(${assets.dashboardbg})` }}
        >
          <div className="flex h-full">
            <div className="w-64 backdrop-blur-sm" />
            <div className="flex-1 p-5">
              <div className="backdrop-blur-sm bg-base-white/95 p-7 h-full rounded-xl shadow-sm flex items-center justify-center">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                  <p className="text-gray-500">Loading sessions...</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="h-screen w-screen overflow-hidden">
        <div
          className="w-full h-full bg-cover bg-center"
          style={{ backgroundImage: `url(${assets.dashboardbg})` }}
        >
          <div className="flex h-full">
            {/* Sidebar */}
            <div className="w-64 backdrop-blur-sm">
              <div className="h-full flex flex-col p-6">
                <div className="flex items-center gap-2 mb-8">
                  <img className="w-6 h-6" src={assets.logo} alt="Logo" />
                  <h1 className="text-3xl font-bold">Tutor</h1>
                </div>
                <nav className="flex-1">
                  <button
                    onClick={() => navigate("/dashboard")}
                    className="flex items-center gap-2 w-full p-4 text-left text-sm font-bold tracking-wide rounded-xl transition-colors mb-2 hover:bg-primary/20"
                  >
                    <span className="text-xl">🏠</span>
                    <span className="flex-1">Dashboard</span>
                  </button>
                  <button
                    onClick={() => navigate("/tutor/setup")}
                    className="flex items-center gap-2 w-full p-4 text-left text-sm font-bold tracking-wide rounded-xl transition-colors mb-2 bg-primary text-white"
                  >
                    <span className="text-xl">📚</span>
                    <span className="flex-1">Tutor Mode</span>
                  </button>
                </nav>
              </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 p-5">
              <div className="backdrop-blur-sm bg-base-white/95 p-7 h-full rounded-xl shadow-sm flex items-center justify-center">
                <div className="text-center max-w-md">
                  <div className="text-7xl mb-6">📚</div>
                  <h3 className="text-2xl font-bold mb-3 text-gray-800">Start Your First Session</h3>
                  <p className="text-gray-500 mb-8">
                    Use Tutor Mode to learn and practice topics from your notebook.
                  </p>
                  <button
                    className="px-8 py-4 bg-gradient-to-r from-primary to-primary/80 text-white rounded-xl font-medium hover:from-primary-hover hover:to-primary/80 transition-all shadow-lg shadow-primary/30 hover:shadow-xl hover:scale-105"
                    onClick={() => navigate("/tutor/setup")}
                  >
                    Start Session
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden">
      <div
        className="w-full h-full bg-cover bg-center"
        style={{ backgroundImage: `url(${assets.dashboardbg})` }}
      >
        <div className="flex h-full">
          {/* Sidebar */}
          <div className="w-64 backdrop-blur-sm">
            <div className="h-full flex flex-col p-6">
              <div className="flex items-center gap-2 mb-8">
                <img className="w-6 h-6" src={assets.logo} alt="Logo" />
                <h1 className="text-3xl font-bold">Tutor</h1>
              </div>
              <nav className="flex-1">
                <button
                  onClick={() => navigate("/dashboard")}
                  className="flex items-center gap-2 w-full p-4 text-left text-sm font-bold tracking-wide rounded-xl transition-colors mb-2 hover:bg-primary/20"
                >
                  <span className="text-xl">🏠</span>
                  <span className="flex-1">Dashboard</span>
                </button>
                <button
                  onClick={() => navigate("/tutor/setup")}
                  className="flex items-center gap-2 w-full p-4 text-left text-sm font-bold tracking-wide rounded-xl transition-colors mb-2 bg-primary text-white"
                >
                  <span className="text-xl">📚</span>
                  <span className="flex-1">Tutor Mode</span>
                </button>
              </nav>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 p-5">
            <div className="backdrop-blur-sm bg-base-white/95 p-7 h-full rounded-xl shadow-sm">
              {/* Header */}
              <div className="flex items-center gap-4 mb-8">
                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-3xl shadow-md">
                  📊
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-gray-800">Your Sessions</h1>
                  <p className="text-gray-500">{sessions.length} session{sessions.length !== 1 ? 's' : ''}</p>
                </div>
              </div>

              {/* Sessions Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {sessions.map((session) => (
                  <div
                    key={session.id}
                    className="group relative h-[220px] rounded-xl overflow-hidden shadow-sm hover:shadow-xl transition-all cursor-pointer bg-gradient-to-br from-gray-50 to-gray-100"
                    onClick={() => navigate(`/tutor/${session.id}`)}
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

                    {/* Status Badge */}
                    <div className="absolute top-3 right-3">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                        session.currentPhase === "completed"
                          ? "bg-green-100 text-green-700"
                          : session.currentPhase === "paused"
                          ? "bg-yellow-100 text-yellow-700"
                          : "bg-primary/10 text-primary"
                      }`}>
                        {session.currentPhase}
                      </span>
                    </div>

                    {/* Date */}
                    <div className="absolute top-3 left-3">
                      <p className="text-xs text-white/60">
                        {formatDate(session.createdAt)}
                      </p>
                    </div>

                    {/* Content */}
                    <div className="absolute bottom-0 p-4 w-full">
                      <h3 className="text-lg font-semibold text-white truncate">
                        {session.weakTopics.slice(0, 3).join(", ")}
                        {session.weakTopics.length > 3 &&
                          ` +${session.weakTopics.length - 3} more`}
                      </h3>
                      <div className="flex items-center gap-4 text-sm text-white/80 mt-2">
                        <span className="flex items-center gap-1">
                          ⏱️ {session.availableMinutes} min
                        </span>
                        <span className="flex items-center gap-1">
                          📚 {session.topicsCompleted}/{session.totalTopics}
                        </span>
                      </div>

                      {/* Progress Bar */}
                      {session.currentPhase !== "completed" && (
                        <div className="mt-3">
                          <div className="h-1.5 bg-white/20 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-primary to-primary/70 rounded-full"
                              style={{ width: `${(session.topicsCompleted / session.totalTopics) * 100}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Hover Button */}
                      <div className="absolute bottom-16 left-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                        {session.currentPhase === "completed" ? (
                          <button
                            className="w-full py-2 bg-white/20 backdrop-blur-sm text-white rounded-lg text-sm font-medium hover:bg-white/30 transition-colors"
                          >
                            View Summary
                          </button>
                        ) : (
                          <button
                            className="w-full py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-hover transition-colors shadow-md"
                          >
                            {session.currentPhase === "paused" ? "Resume" : "Continue"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TutorProgress;