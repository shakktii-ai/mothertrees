import { NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { connectDB } from '@/lib/db';
import { requireAuth, buildDistrictScopeFilter } from '@/lib/auth';
import MotherTree from '@/models/MotherTree';
import SeedLot from '@/models/SeedLot';
import SeedIssue from '@/models/SeedIssue';

function toCsvCell(val) {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(request) {
  try {
    const { user, errorResponse } = await requireAuth({ requireApproved: false });
    if (errorResponse) return errorResponse;

    await connectDB();
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'plus-trees';
    const format = searchParams.get('format') || 'csv';

    const treeScope = buildDistrictScopeFilter(user, 'assignedDistrict');
    const lotScope = buildDistrictScopeFilter(user, 'districtName');

    let columns = [];
    let rows = [];
    let sheetName = 'Report';

    if (type === 'plus-trees') {
      sheetName = 'Plus Tree Register';
      const trees = await MotherTree.find(treeScope)
        .populate('speciesId', 'code botanicalName englishName marathiName')
        .populate('taggerId', 'name role')
        .sort({ createdAt: -1 })
        .lean();
      columns = [
        'Tree Code',
        'Status',
        'Species Code',
        'Botanical Name',
        'English Name',
        'Marathi Name',
        'District',
        'Range',
        'Beat',
        'Tag No',
        'Latitude',
        'Longitude',
        'Height (m)',
        'GBH (cm)',
        'Clear Bole (m)',
        'Score',
        'Verdict',
        'Tagger',
      ];
      rows = trees.map((t) => [
        t.treeCode || '',
        t.status,
        t.speciesId?.code || '',
        t.speciesId?.botanicalName || '',
        t.speciesId?.englishName || '',
        t.speciesId?.marathiName || '',
        t.assignedDistrict,
        t.assignedRange || t.declaredRange || '',
        t.assignedBeat || t.declaredBeat || '',
        t.physicalTagNo || '',
        t.deviceGps?.lat ?? '',
        t.deviceGps?.lng ?? '',
        t.measurements?.heightM ?? '',
        t.measurements?.gbhCm ?? '',
        t.measurements?.clearBoleM ?? '',
        t.originalScore?.total ?? '',
        t.originalScore?.verdict ?? '',
        t.taggerId?.name || '',
      ]);
    } else if (type === 'seed-ledger') {
      sheetName = 'Seed Lot Ledger';
      const [lots, issues] = await Promise.all([
        SeedLot.find(lotScope)
          .populate('treeId', 'treeCode')
          .populate('speciesId', 'code botanicalName englishName marathiName')
          .sort({ collectionDate: -1 })
          .lean(),
        SeedIssue.find(lotScope).populate('nurseryId', 'name code').lean(),
      ]);
      const issuesByLot = new Map();
      for (const iss of issues) {
        const k = String(iss.seedLotId);
        if (!issuesByLot.has(k)) issuesByLot.set(k, []);
        issuesByLot.get(k).push(iss);
      }
      columns = [
        'Lot Code',
        'Mother Tree',
        'Species (EN / MR)',
        'District',
        'Collection Date',
        'Collected (kg)',
        'Estimated Seeds',
        'Germination %',
        'Viable Seeds',
        'Issued (kg)',
        'Remaining (kg)',
        'Store',
        'Nursery Issues & Saplings',
      ];
      rows = lots.map((l) => {
        const lotIssues = issuesByLot.get(String(l._id)) || [];
        const issueSummary = lotIssues
          .map(
            (i) =>
              `${i.issueCode}: ${i.quantityKg}kg -> ${i.nurseryId?.name || ''} (${i.latestSaplingCount || 0} saplings)`
          )
          .join(' | ');
        return [
          l.lotCode,
          l.treeId?.treeCode || '',
          `${l.speciesId?.englishName || ''} / ${l.speciesId?.marathiName || ''}`,
          l.districtName,
          new Date(l.collectionDate).toISOString().slice(0, 10),
          l.cleanWeightKg,
          l.estimatedSeeds,
          l.germinationPct ?? 'Pending',
          l.viableSeeds ?? 'Pending',
          l.issuedWeightKg,
          l.remainingWeightKg,
          l.storeLocation,
          issueSummary,
        ];
      });
    } else {
      sheetName = 'Seed Availability';
      const lots = await SeedLot.find(lotScope)
        .populate('speciesId', 'code botanicalName englishName marathiName isShortViability')
        .lean();
      const map = new Map();
      for (const l of lots) {
        const sp = l.speciesId;
        if (!sp) continue;
        const k = `${l.districtName}::${sp.code}`;
        if (!map.has(k)) {
          map.set(k, {
            district: l.districtName,
            code: sp.code,
            botanical: sp.botanicalName,
            english: sp.englishName,
            marathi: sp.marathiName,
            shortViab: sp.isShortViability ? 'Yes' : 'No',
            collected: 0,
            issued: 0,
            available: 0,
          });
        }
        const r = map.get(k);
        r.collected += Number(l.cleanWeightKg || 0);
        r.issued += Number(l.issuedWeightKg || 0);
        r.available += Number(l.remainingWeightKg || 0);
      }
      columns = [
        'District',
        'Species Code',
        'Botanical Name',
        'English Name',
        'Marathi Name',
        'Short Viability',
        'Collected (kg)',
        'Issued (kg)',
        'Available (kg)',
      ];
      rows = Array.from(map.values()).map((r) => [
        r.district,
        r.code,
        r.botanical,
        r.english,
        r.marathi,
        r.shortViab,
        r.collected,
        r.issued,
        r.available,
      ]);
    }

    if (format === 'xlsx') {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet(sheetName);
      ws.addRow(columns);
      ws.getRow(1).font = { bold: true };
      for (const r of rows) ws.addRow(r);
      ws.columns.forEach((col) => {
        col.width = 20;
      });
      const buf = await wb.xlsx.writeBuffer();
      return new NextResponse(buf, {
        status: 200,
        headers: {
          'Content-Type':
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${type}-${Date.now()}.xlsx"`,
        },
      });
    }

    // UTF-8 BOM for clean Devanagari rendering in Microsoft Excel
    const bom = '\uFEFF';
    const csvContent =
      bom +
      [columns.map(toCsvCell).join(','), ...rows.map((r) => r.map(toCsvCell).join(','))].join(
        '\r\n'
      );

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${type}-${Date.now()}.csv"`,
      },
    });
  } catch (err) {
    console.error('Export GET error:', err);
    return NextResponse.json({ error: 'Failed to generate export.' }, { status: 500 });
  }
}
