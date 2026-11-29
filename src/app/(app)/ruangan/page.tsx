"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Building2, DoorOpen, Search, Users, Wind } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/feedback";
import { Pagination } from "@/components/ui/pagination";

type RoomItem = {
  room: {
    id: string;
    code: string;
    name: string;
    floor: number;
    capacity: number;
    facilities: string[];
    status: string;
    isLab: boolean;
    requiresLabApproval: boolean;
    description: string | null;
  };
  buildingName: string;
  buildingCode: string;
};

type Building = { id: string; code: string; name: string };

export default function RuanganPage() {
  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [buildingId, setBuildingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pageSize = 12;

  useEffect(() => {
    fetch("/api/v1/buildings").then((r) => r.json()).then((d) => d.ok && setBuildings(d.data.items));
  }, []);

  useEffect(() => {
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
        if (q) p.set("q", q);
        if (buildingId) p.set("buildingId", buildingId);
        const res = await fetch(`/api/v1/rooms?${p}`);
        const d = await res.json();
        if (!res.ok) throw new Error(d.error);
        setRooms(d.data.items);
        setTotal(d.data.total);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Gagal memuat");
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [page, q, buildingId]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Daftar Ruangan</h1>
        <p className="text-sm text-slate-500">Seluruh ruangan Fakultas Ilmu Komputer: kelas, laboratorium, ruang rapat, auditorium, dan fasilitas lain.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Cari nama/kode ruangan..." className="pl-9" />
        </div>
        <Select value={buildingId} onChange={(e) => { setBuildingId(e.target.value); setPage(1); }} className="w-64">
          <option value="">Semua Gedung</option>
          {buildings.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </Select>
      </div>

      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorState message={error} />
      ) : rooms.length === 0 ? (
        <Card>
          <CardBody>
            <EmptyState title="Ruangan tidak ditemukan" message="Coba ubah kata kunci atau filter gedung." />
          </CardBody>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map(({ room, buildingName }) => (
              <Link key={room.id} href={`/ruangan/${room.id}`}>
                <Card className="h-full transition hover:border-navy-300 hover:shadow-md">
                  <CardBody className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-800 text-white">
                        <DoorOpen className="h-5 w-5" />
                      </div>
                      <StatusBadge status={room.status} />
                    </div>
                    <h3 className="mt-3 font-bold text-slate-900">{room.name}</h3>
                    <p className="text-xs text-slate-500">
                      <Building2 className="mr-1 inline h-3 w-3" />
                      {buildingName} · Lt. {room.floor} · kode {room.code}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                      <Badge className="bg-slate-100 text-slate-600 border-slate-200">
                        <Users className="mr-1 h-3 w-3" /> {room.capacity} orang
                      </Badge>
                      {room.isLab && <Badge className="bg-violet-50 text-violet-700 border-violet-200">Lab{room.requiresLabApproval ? " · perlu izin" : ""}</Badge>}
                      {room.facilities.slice(0, 3).map((f) => (
                        <Badge key={f} className="bg-navy-50 text-navy-700 border-navy-100">
                          {f}
                        </Badge>
                      ))}
                      {room.facilities.length > 3 && <Badge className="bg-slate-50 text-slate-500 border-slate-200">+{room.facilities.length - 3}</Badge>}
                    </div>
                  </CardBody>
                </Card>
              </Link>
            ))}
          </div>
          <Pagination page={page} pageSize={pageSize} total={total} onPage={setPage} />
        </>
      )}
    </div>
  );
}
