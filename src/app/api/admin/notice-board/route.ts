import { requireAdmin } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { getClientIp } from "@/lib/rate-limit";
import {
  getNoticeBoardSetting,
  isNoticeBoardSetting,
  setNoticeBoardSetting,
} from "@/lib/notice-board";

export async function GET() {
  const auth = await requireAdmin({ permission: "content.announcements" });
  if (!auth.ok) return auth.response;
  const notice = await getNoticeBoardSetting();
  return Response.json({ notice });
}

export async function PUT(request: Request) {
  const auth = await requireAdmin({ permission: "content.announcements" });
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => null)) as unknown;
  const notice = (body as { notice?: unknown } | null)?.notice;
  if (!isNoticeBoardSetting(notice)) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }
  if (!notice.titleTh.trim() || !notice.bodyTh.trim()) {
    return Response.json(
      { error: "Thai title and body are required" },
      { status: 400 },
    );
  }

  const saved = await setNoticeBoardSetting(notice);
  await writeAuditLog({
    actor: auth.session,
    action: "notice_board.update",
    entity: "AppSetting",
    entityId: "home_notice_board",
    summary: `Updated home notice board (enabled=${saved.enabled})`,
    ip: getClientIp(request),
  });

  return Response.json({ notice: saved });
}
