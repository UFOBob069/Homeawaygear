"use client";

import { hostRequest } from "@/lib/host-client";
import { pgBackend } from "@/lib/pg-client";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth, useProvider, useLeads } from "@/lib/hooks";
import { Button } from "@/components/ui/Button";
import { LeadStatus } from "@/types";
import { Mail, Calendar, MapPin } from "lucide-react";
import toast from "react-hot-toast";

const STATUS_STYLES: Record<LeadStatus, string> = {
  new: "bg-blue-100 text-blue-800",
  contacted: "bg-yellow-100 text-yellow-800",
  closed: "bg-gray-100 text-gray-800",
};

export default function LeadsPage() {
  const { user } = useAuth();
  const { provider } = useProvider(user?.uid);
  const { leads, loading } = useLeads(provider?.id);

  const updateStatus = async (leadId: string, status: LeadStatus) => {
    try {
      if (pgBackend)
        await hostRequest("dashboard", { lead: leadId, status }, "PATCH");
      else await updateDoc(doc(db, "leads", leadId), { status });
      toast.success(`Lead marked as ${status}`);
    } catch (err) {
      toast.error("Failed to update");
    }
  };

  if (loading) return <div className="text-gray-500">Loading...</div>;

  // Sort leads: new first, then by createdAt desc
  const sorted = [...leads].sort((a, b) => {
    if (a.status === "new" && b.status !== "new") return -1;
    if (b.status === "new" && a.status !== "new") return 1;
    const aTime = a.createdAt?.toMillis?.() || 0;
    const bTime = b.createdAt?.toMillis?.() || 0;
    return bTime - aTime;
  });

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900">Traveler inquiries</h1>
      <p className="text-sm mt-3">
        Replying from your email app shares your address with that traveler.
      </p>
      <p className="text-sm text-gray-600">
        {leads.filter((l) => l.status === "new").length} new, {leads.length}{" "}
        total
      </p>

      {sorted.length === 0 ? (
        <div className="mt-8 rounded-lg border bg-white p-12 text-center">
          <p className="text-gray-600">
            No leads yet. They&apos;ll appear here when customers request
            quotes.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {sorted.map((lead) => (
            <div
              key={lead.id}
              className={`rounded-lg border bg-white p-5 shadow-sm break-words ${
                lead.status === "new" ? "border-l-4 border-l-blue-500" : ""
              }`}
            >
              <div className="flex flex-wrap items-start justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="font-semibold text-gray-900">
                      {lead.customerName}
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        STATUS_STYLES[lead.status]
                      }`}
                    >
                      {lead.status}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-3 text-sm text-gray-500 break-all">
                    <span className="flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5" />{" "}
                      <a
                        className="underline"
                        href={"mailto:" + lead.customerEmail}
                      >
                        {lead.customerEmail}
                      </a>
                    </span>
                    {lead.destination && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" /> {lead.destination}
                      </span>
                    )}
                    {lead.dates && (
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" /> {lead.dates}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-xs text-gray-400">
                  {lead.createdAt?.toDate?.()?.toLocaleDateString() || ""}
                </div>
              </div>

              {lead.requestedCategories.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {lead.requestedCategories.map((cat) => (
                    <span
                      key={cat}
                      className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
              )}

              {lead.message && (
                <p className="mt-3 text-sm text-gray-700 whitespace-pre-line">
                  {lead.message}
                </p>
              )}

              <div className="mt-4 flex gap-2">
                {lead.status === "new" && (
                  <Button
                    size="sm"
                    onClick={() => updateStatus(lead.id, "contacted")}
                  >
                    Mark Contacted
                  </Button>
                )}
                {lead.status === "contacted" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateStatus(lead.id, "closed")}
                  >
                    Close Lead
                  </Button>
                )}
                {lead.status === "closed" && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => updateStatus(lead.id, "new")}
                  >
                    Reopen
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
