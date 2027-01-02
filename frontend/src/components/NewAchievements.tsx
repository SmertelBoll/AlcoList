import { useEffect, useRef } from "react";
import { router } from "expo-router";
import { useAuth } from "@/auth/AuthProvider";
import { useAchievements } from "@/data/achievements";
import { useSyncState } from "@/data/hooks";
import { useSocial } from "@/data/social";
import { useI18n } from "@/i18n/I18nProvider";
import { readJson, writeJson } from "@/storage/json";
import { useToast } from "./Toast";

// Says it once when something is achieved. What was there before this device first looked is not news.
export function NewAchievements() {
  const { user } = useAuth();
  const { t } = useI18n();
  const toast = useToast();
  const earned = useAchievements().filter((item) => item.earned).map((item) => item.id).join(",");
  // On a new device the calendar is empty until the first sync: what arrives with it isn't news either.
  const { lastSyncedAt } = useSyncState();
  const { loaded } = useSocial();
  const ready = Boolean(lastSyncedAt) && loaded;
  const key = `achievements.${user?.id}`;
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    if (!ready) return;
    const check = async () => {
      const ids = earned ? earned.split(",") : [];
      const seen = await readJson<string[]>(key);
      const fresh = ids.filter((id) => !seen?.includes(id));
      if (seen && !fresh.length) return;
      await writeJson(key, [...(seen ?? []), ...fresh]);
      if (!seen) return;
      const title = fresh.length === 1 ? t("ach.new", { title: t(`ach.${fresh[0]}`) }) : t("ach.newMany", { count: fresh.length });
      toast.show(title, { action: { label: t("common.open"), onPress: () => router.navigate("/achievements") } });
    };
    queue.current = queue.current.then(check).catch(() => {});
    // Only when there is something new, not when the language or the toast changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earned, key, ready]);
  return null;
}
