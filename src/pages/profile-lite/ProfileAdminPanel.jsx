import React, { useEffect, useState } from "react";
import {
  listProfilesForAdmin,
  updateProfileAdminFields
} from "../../lib/supabaseClient.js";

const PLAN_OPTIONS = [
  { value: "start", label: "Start" },
  { value: "practic", label: "Практик" },
  { value: "master", label: "Мастер" }
];

const STATUS_OPTIONS = [
  { value: "draft", label: "draft" },
  { value: "pending", label: "pending" },
  { value: "approved", label: "approved" },
  { value: "rejected", label: "rejected" }
];

function shortAdminUserId(value) {
  const text = String(value || "").trim();
  if (!text) return "нет";
  if (text.length <= 12) return text;
  return `${text.slice(0, 8)}...${text.slice(-4)}`;
}

function initialPlan(profile) {
  return profile?.account_plan || "start";
}

function initialStatus(profile) {
  return profile?.status || "draft";
}

function safeParticipantErrorMessage(error) {
  const details = error?.details || {};
  const status = Number(details.status || details.code || 0);
  if (status === 401 || status === 403) {
    return "Нет доступа к поиску участников. Войдите администратором и попробуйте снова.";
  }
  return error?.message || "Не удалось найти участника. Проверьте Supabase/RLS и попробуйте ещё раз.";
}

export default function ProfileAdminPanel({ session }) {
  const [participantSearch, setParticipantSearch] = useState("");
  const [participantProfiles, setParticipantProfiles] = useState([]);
  const [participantPlans, setParticipantPlans] = useState({});
  const [participantStatuses, setParticipantStatuses] = useState({});
  const [completedSearch, setCompletedSearch] = useState(null);
  const [savingByProfileId, setSavingByProfileId] = useState({});
  const [loading, setLoading] = useState(Boolean(session?.access_token));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const hasParticipantQuery = participantSearch.trim().length > 0;
  // A previous search (or previous admin session) must never supply editable rows.
  const hasCurrentResult = completedSearch?.search === participantSearch && completedSearch?.session === session;
  const isSearching = Boolean(session?.access_token && hasParticipantQuery && (loading || !hasCurrentResult));
  const visibleProfiles = hasCurrentResult && !loading ? participantProfiles : [];

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setCompletedSearch(null);
      setParticipantProfiles([]);
      setParticipantPlans({});
      setParticipantStatuses({});
      setError("");
      setMessage("");
      if (!session?.access_token) {
        setLoading(false);
        return;
      }

      if (!participantSearch.trim()) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      try {
        const rows = await listProfilesForAdmin(session, participantSearch);
        if (cancelled) return;
        setParticipantProfiles(rows || []);
        setParticipantPlans(Object.fromEntries((rows || []).map((profile) => [profile.id, initialPlan(profile)])));
        setParticipantStatuses(Object.fromEntries((rows || []).map((profile) => [profile.id, initialStatus(profile)])));
        setCompletedSearch({ search: participantSearch, session });
      } catch (err) {
        if (!cancelled) {
          setError(safeParticipantErrorMessage(err));
          setCompletedSearch({ search: participantSearch, session });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [session, participantSearch]);

  const changeParticipantPlan = (profileId, value) => {
    setParticipantPlans((current) => ({ ...current, [profileId]: value }));
  };

  const changeParticipantStatus = (profileId, value) => {
    setParticipantStatuses((current) => ({ ...current, [profileId]: value }));
  };

  const saveParticipant = async (profileId) => {
    if (!visibleProfiles.some((profile) => profile.id === profileId)) return;
    const nextPlan = participantPlans[profileId] || "start";
    const nextStatus = participantStatuses[profileId] || "draft";
    setError("");
    setMessage("");
    setSavingByProfileId((current) => ({ ...current, [profileId]: true }));

    try {
      const updated = await updateProfileAdminFields(profileId, {
        accountPlan: nextPlan,
        status: nextStatus
      }, session);
      setParticipantProfiles((rows) => rows.map((row) => (
        row.id === profileId
          ? { ...row, ...(updated || {}), account_plan: updated?.account_plan || nextPlan, status: updated?.status || nextStatus }
          : row
      )));
      setParticipantPlans((current) => ({ ...current, [profileId]: updated?.account_plan || nextPlan }));
      setParticipantStatuses((current) => ({ ...current, [profileId]: updated?.status || nextStatus }));
      setMessage("Уровень и статус участника обновлены.");
    } catch (err) {
      setError(err.message || "Не удалось обновить участника.");
    } finally {
      setSavingByProfileId((current) => ({ ...current, [profileId]: false }));
    }
  };

  return (
    <section className="cabinetCard adminParticipantPlans" aria-label="Уровни кабинетов участников">
      <div className="cabinetFormHeader">
        <div>
          <p className="cabinetEyebrow">админ-доступ</p>
          <h2>Уровни кабинетов участников</h2>
        </div>
        <span className="cabinetStatus">{isSearching ? "..." : visibleProfiles.length}</span>
      </div>

      {hasCurrentResult && error && (
        <div className="cabinetError compactNotice">
          <b>Ошибка поиска.</b>
          <p>{error}</p>
        </div>
      )}
      {hasCurrentResult && message && <div className="cabinetSuccess compactNotice">{message}</div>}

      <label className="adminParticipantSearch">
        Поиск участника
        <input
          value={participantSearch}
          onChange={(event) => setParticipantSearch(event.target.value)}
          placeholder="Email или имя участника"
        />
      </label>

      {!hasParticipantQuery && !isSearching && (
        <div className="cabinetNotice compactNotice">
          <b>Введите email или имя участника</b>
          <p>Поиск откроет карточку участника для смены уровня и статуса.</p>
        </div>
      )}
      {isSearching && <div className="cabinetNotice compactNotice">Ищу участника...</div>}
      {hasParticipantQuery && hasCurrentResult && !isSearching && !error && visibleProfiles.length === 0 && (
        <div className="cabinetNotice compactNotice">
          <b>Участник не найден. Проверьте email или создайте профиль.</b>
        </div>
      )}

      {!isSearching && visibleProfiles.length > 0 && (
        <div className="adminParticipantList">
          {visibleProfiles.map((profile) => {
            const currentPlan = initialPlan(profile);
            const selectedPlan = participantPlans[profile.id] || currentPlan;
            const selectedStatus = participantStatuses[profile.id] || initialStatus(profile);
            const planOptions = currentPlan === "pro"
              ? [{ value: "pro", label: "Pro legacy / Практик" }, ...PLAN_OPTIONS]
              : PLAN_OPTIONS;
            return (
              <article className="adminParticipantRow" key={profile.id}>
                <div className="adminParticipantIdentity">
                  <h3>{profile.display_name || "Без имени"}</h3>
                  {profile.email && <p>{profile.email}</p>}
                  <small>user_id: {shortAdminUserId(profile.user_id)}</small>
                </div>
                <span className="cabinetStatus">{selectedStatus}</span>
                <label>
                  Уровень
                  <select value={selectedPlan} onChange={(event) => changeParticipantPlan(profile.id, event.target.value)}>
                    {planOptions.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Статус
                  <select value={selectedStatus} onChange={(event) => changeParticipantStatus(profile.id, event.target.value)}>
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </label>
                <button
                  className="cabinetPrimary"
                  type="button"
                  onClick={() => saveParticipant(profile.id)}
                  disabled={Boolean(savingByProfileId[profile.id])}
                >
                  {savingByProfileId[profile.id] ? "Сохраняю..." : "Сохранить уровень"}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
