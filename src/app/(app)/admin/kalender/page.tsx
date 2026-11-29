import { RoomCalendar } from "@/components/calendar/room-calendar";

export const metadata = { title: "Kalender Semua Ruangan" };

export default function AdminKalenderPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Kalender Semua Ruangan</h1>
        <p className="text-sm text-slate-500">Pantau seluruh jadwal peminjaman dan blokir pemeliharaan.</p>
      </div>
      <RoomCalendar admin />
    </div>
  );
}
