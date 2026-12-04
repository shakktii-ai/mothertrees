'use client';

import { useEffect, useState } from 'react';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import AppShell from '@/components/AppShell';
import QrCodeCanvas from '@/components/QrCodeCanvas';

export default function ReportsAndExportsPage() {
  const [trees, setTrees] = useState([]);
  const [dash, setDash] = useState(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/trees?status=APPROVED').then((r) => r.json()).catch(() => ({})),
      fetch('/api/dashboard').then((r) => r.json()).catch(() => null),
    ])
      .then(([t, d]) => {
        setTrees(t?.trees || []);
        if (d && !d.offline) setDash(d);
      })
      .catch(() => {});
  }, []);

  const generateMonthlyPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Maharashtra Forest Department', 14, 18);
    doc.setFontSize(12);
    doc.text('Mother Tree Seed Sourcing - Monthly District Report', 14, 26);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, 14, 33);

    const kpis = dash?.kpis || {};
    autoTable(doc, {
      startY: 40,
      head: [['Metric', 'Value']],
      body: [
        ['Approved Plus Trees', String(kpis.approvedTrees ?? 0)],
        ['Total Tagged Trees', String(kpis.totalTrees ?? 0)],
        ['Seed Collected (kg)', String(kpis.totalCollectedKg ?? 0)],
        ['Seed Issued (kg)', String(kpis.totalIssuedKg ?? 0)],
        ['Seed Available (kg)', String(kpis.totalAvailableKg ?? 0)],
        ['Saplings Raised', String(kpis.totalSaplings ?? 0)],
        ['Active Needs-Attention Flags', String(dash?.flags?.length ?? 0)],
      ],
    });

    if ((dash?.flags || []).length > 0) {
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 10,
        head: [['Severity', 'Record', 'District', 'Flag']],
        body: dash.flags.slice(0, 20).map((f) => [f.severity, f.entityCode, f.district, f.title]),
      });
    }

    doc.save(`monthly-mother-tree-report-${Date.now()}.pdf`);
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <AppShell>
      <div className="no-print">
        <h1 className="text-2xl font-bold text-slate-900">Reports, Exports & QR Tree Cards</h1>
        <p className="text-sm text-slate-500">
          Download UTF-8 Devanagari-safe CSV & Excel registers, Monthly PDF, or print physical QR tag cards.
        </p>
      </div>

      <div className="no-print grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: 'Plus Tree Register',
            desc: 'All mother trees with GPS, measurements, score, and species.',
            type: 'plus-trees',
          },
          {
            title: 'Seed Lot Ledger',
            desc: 'Collection, germination, nursery issues, and sapling trace.',
            type: 'seed-ledger',
          },
          {
            title: 'Seed Availability',
            desc: 'Species & district stock summary (collected, issued, remaining).',
            type: 'seed-availability',
          },
        ].map((exp) => (
          <div key={exp.type} className="card flex flex-col justify-between gap-3">
            <div>
              <div className="font-bold text-slate-900">{exp.title}</div>
              <p className="mt-1 text-xs text-slate-500">{exp.desc}</p>
            </div>
            <div className="flex gap-2">
              <a
                href={`/api/reports/export?type=${exp.type}&format=xlsx`}
                className="btn-primary flex-1 text-xs"
              >
                <FileSpreadsheet className="h-4 w-4" /> Excel
              </a>
              <a
                href={`/api/reports/export?type=${exp.type}&format=csv`}
                className="btn-secondary flex-1 text-xs"
              >
                CSV
              </a>
            </div>
          </div>
        ))}

        <div className="card flex flex-col justify-between gap-3">
          <div>
            <div className="font-bold text-slate-900">Monthly District PDF</div>
            <p className="mt-1 text-xs text-slate-500">
              Summary KPIs, collections, saplings, and Needs-Attention flags.
            </p>
          </div>
          <button type="button" onClick={generateMonthlyPdf} className="btn-primary text-xs">
            <FileText className="h-4 w-4" /> Download PDF
          </button>
        </div>
      </div>

      {/* Printable QR Tree Cards Sheet */}
      <div className="card space-y-4">
        <div className="no-print flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Printable QR Tree Tag Cards ({trees.length} Approved Plus Trees)
            </h2>
            <p className="text-xs text-slate-500">
              Print and laminate physical tags linking directly to each tree record.
            </p>
          </div>
          <button type="button" onClick={() => window.print()} className="btn-secondary">
            <Printer className="h-4 w-4" /> Print QR Sheet
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {trees.map((tr) => (
            <div
              key={tr._id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-300 bg-white p-3"
            >
              <div className="space-y-1">
                <div className="text-[10px] font-bold uppercase text-forest-700">
                  MahaForest Plus Tree
                </div>
                <div className="text-sm font-extrabold text-slate-900">{tr.treeCode}</div>
                <div className="text-xs font-semibold text-slate-800">
                  {tr.speciesId?.englishName} / {tr.speciesId?.marathiName}
                </div>
                <div className="text-[11px] text-slate-500">
                  {tr.assignedDistrict} • {tr.assignedRange}
                </div>
                <div className="text-[11px] text-slate-500">Tag: {tr.physicalTagNo || '-'}</div>
              </div>
              <QrCodeCanvas value={`${origin}/trees/${tr._id}`} size={92} />
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
