import { RoomCalendar } from "@/components/calendar/room-calendar";

export const metadata = { title: "Kalender Ruangan" };

export default function KalenderPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Kalender Ketersediaan Ruangan</h1>
        <p className="text-sm text-slate-500">
          Tampilan bulanan, mingguan, dan daftar. Kuning = menunggu verifikasi (slot ditahan), hijau = disetujui.
        </p>
      </div>
      <RoomCalendar />
    </div>
  );
}
