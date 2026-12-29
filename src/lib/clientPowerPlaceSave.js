// UI-only client-save receipt interpretation. This never changes the DB payload,
// retries a create, or displays provider text/identifiers.
const PROGRESS = Object.freeze({
  countRows: "Проверяем лимит сохранённых мандал…",
  POST: "Отправляем мандалу в Supabase…",
  insertReturned: "Получили ответ Supabase…",
  hydrate: "Подготавливаем изображения…"
});

const FAILURE = Object.freeze({
  preflight: { status: "error", code: "CLIENT_SAVE_PREFLIGHT", message: "Не удалось начать сохранение. Черновик сохранён на экране." },
  countRows: { status: "error", code: "CLIENT_SAVE_LIMIT_CHECK", message: "Не пройдена проверка лимита сохранённых мандал. Запись не отправлялась. Проверьте лимит и подключение." },
  POST: { status: "uncertain", code: "CLIENT_SAVE_INSERT_UNCONFIRMED", message: "Supabase не подтвердил сохранение для клиента. Сначала проверьте список сохранённых мандал, чтобы не создать дубликат." },
  insertReturned: { status: "uncertain", code: "CLIENT_SAVE_RECEIPT_MISSING", message: "Ответ получен, но номер сохранённой записи не подтверждён. Сначала проверьте список сохранённых мандал." },
  hydrate: { status: "uncertain", code: "CLIENT_SAVE_RECEIPT_MISSING", message: "Не удалось подтвердить номер записи при подготовке изображений. Сначала проверьте список сохранённых мандал." }
});
function resultFor(stage) {
  const safe = FAILURE[stage] || FAILURE.preflight;
  return { ...safe, message: safe.message + " (" + safe.code + ")" };
}

export async function saveClientPowerPlaceComposition({ create, payload, plan, session, onProgress = () => {} }) {
  let stage = "preflight";
  try {
    const row = await create(payload, plan, session, {
      onStage: (next) => {
        if (!Object.hasOwn(PROGRESS, next)) return;
        stage = next;
        onProgress(PROGRESS[next]);
      }
    });
    if (typeof row?.id !== "string" || !row.id.trim()) return resultFor(stage === "preflight" || stage === "countRows" ? "insertReturned" : stage);
    if (row.__hydration_warning) {
      const { __hydration_error: ignoredDiagnostic, ...confirmed } = row;
      return {
        status: "saved-pending", row: confirmed, code: "CLIENT_SAVE_IMAGES_PENDING",
        message: "Мандала сохранена для клиента. Изображения ещё подготавливаются; обновите список при необходимости. Повторно сохранять не нужно."
      };
    }
    return { status: "success", row, code: "CLIENT_SAVE_CONFIRMED", message: "Сохранено для клиента." };
  } catch (error) {
    const reported = error?.details?.stage;
    // Only accept known stages; do not display raw error, hint, or payload.
    if (reported === "countRows" || reported === "POST" || reported === "hydrate") stage = reported;
    return resultFor(stage);
  }
}

export function clientPowerPlaceSaveLocked(status) {
  return ["loading", "uncertain", "saved-pending"].includes(status);
}
