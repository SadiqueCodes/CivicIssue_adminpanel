import jsPDF from 'jspdf';
import 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { supabase } from './supabase';

declare module 'jspdf' {
  interface jsPDF {
    autoTable: (options: any) => jsPDF;
  }
}

interface ReportData {
  issues?: any[];
  startDate?: Date;
  endDate?: Date;
  category?: string;
  status?: string;
}

export async function generatePDFReport(data: ReportData) {
  const pdf = new jsPDF();
  const currentDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  // Header
  pdf.setFontSize(24);
  pdf.setTextColor(31, 41, 55);
  pdf.text('CivicIssue Report', 105, 20, { align: 'center' });

  // Report metadata
  pdf.setFontSize(10);
  pdf.setTextColor(107, 114, 128);
  pdf.text(`Generated on: ${currentDate}`, 105, 30, { align: 'center' });
  
  if (data.startDate || data.endDate) {
    const dateRange = `${data.startDate ? data.startDate.toLocaleDateString() : 'All'} - ${data.endDate ? data.endDate.toLocaleDateString() : 'Present'}`;
    pdf.text(`Date Range: ${dateRange}`, 105, 37, { align: 'center' });
  }

  // Summary Statistics
  const issues = data.issues || [];
  const totalIssues = issues.length;
  const resolvedIssues = issues.filter(i => i.status === 'resolved').length;
  const pendingIssues = issues.filter(i => i.status === 'pending').length;
  const inProgressIssues = issues.filter(i => i.status === 'in_progress').length;
  const criticalIssues = issues.filter(i => i.priority === 'critical').length;

  pdf.setFontSize(14);
  pdf.setTextColor(31, 41, 55);
  pdf.text('Executive Summary', 14, 50);

  pdf.setFontSize(10);
  pdf.setTextColor(75, 85, 99);
  const summaryData = [
    ['Total Issues', totalIssues.toString()],
    ['Resolved', `${resolvedIssues} (${((resolvedIssues / totalIssues) * 100).toFixed(1)}%)`],
    ['In Progress', `${inProgressIssues} (${((inProgressIssues / totalIssues) * 100).toFixed(1)}%)`],
    ['Pending', `${pendingIssues} (${((pendingIssues / totalIssues) * 100).toFixed(1)}%)`],
    ['Critical Priority', criticalIssues.toString()],
  ];

  pdf.autoTable({
    startY: 55,
    head: [['Metric', 'Value']],
    body: summaryData,
    theme: 'grid',
    headStyles: { fillColor: [79, 70, 229] },
    margin: { left: 14 },
    columnStyles: {
      0: { cellWidth: 60 },
      1: { cellWidth: 40 }
    }
  });

  // Issues by Category
  const categoryBreakdown = issues.reduce((acc: any, issue) => {
    acc[issue.category] = (acc[issue.category] || 0) + 1;
    return acc;
  }, {});

  const categoryData = Object.entries(categoryBreakdown).map(([cat, count]) => [
    cat,
    count.toString(),
    `${((count as number / totalIssues) * 100).toFixed(1)}%`
  ]);

  pdf.setFontSize(14);
  pdf.text('Issues by Category', 14, pdf.autoTable.previous.finalY + 15);

  pdf.autoTable({
    startY: pdf.autoTable.previous.finalY + 20,
    head: [['Category', 'Count', 'Percentage']],
    body: categoryData,
    theme: 'grid',
    headStyles: { fillColor: [79, 70, 229] },
    margin: { left: 14 }
  });

  // Detailed Issues Table
  pdf.addPage();
  pdf.setFontSize(14);
  pdf.text('Detailed Issues List', 14, 20);

  const issueTableData = issues.slice(0, 50).map(issue => [
    issue.id.substring(0, 8),
    issue.title.substring(0, 30),
    issue.category,
    issue.priority,
    issue.status,
    new Date(issue.created_at).toLocaleDateString()
  ]);

  pdf.autoTable({
    startY: 25,
    head: [['ID', 'Title', 'Category', 'Priority', 'Status', 'Created']],
    body: issueTableData,
    theme: 'striped',
    headStyles: { fillColor: [79, 70, 229] },
    margin: { left: 14 },
    styles: { fontSize: 8, cellPadding: 2 },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 60 },
      2: { cellWidth: 30 },
      3: { cellWidth: 25 },
      4: { cellWidth: 25 },
      5: { cellWidth: 25 }
    }
  });

  // Footer
  const pageCount = pdf.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    pdf.setPage(i);
    pdf.setFontSize(8);
    pdf.setTextColor(156, 163, 175);
    pdf.text(
      `Page ${i} of ${pageCount} | CivicIssue Management System | Confidential`,
      105,
      pdf.internal.pageSize.height - 10,
      { align: 'center' }
    );
  }

  return pdf;
}

export async function generateExcelReport(data: ReportData) {
  const issues = data.issues || [];
  
  // Prepare data for Excel
  const worksheetData = issues.map(issue => ({
    'Issue ID': issue.id,
    'Title': issue.title,
    'Description': issue.description,
    'Category': issue.category,
    'Priority': issue.priority,
    'Status': issue.status,
    'Location': issue.location?.address || 'N/A',
    'Reporter': issue.user_name || issue.user_email,
    'Assigned To': issue.assigned_to || 'Unassigned',
    'Created Date': new Date(issue.created_at).toLocaleDateString(),
    'Updated Date': new Date(issue.updated_at).toLocaleDateString(),
    'Resolved Date': issue.resolved_at ? new Date(issue.resolved_at).toLocaleDateString() : 'Not Resolved',
    'Votes': issue.votes || 0,
    'Comments': issue.comments_count || 0
  }));

  // Create workbook and worksheets
  const wb = XLSX.utils.book_new();
  
  // Main data worksheet
  const ws = XLSX.utils.json_to_sheet(worksheetData);
  
  // Set column widths
  const colWidths = [
    { wch: 36 },  // Issue ID
    { wch: 40 },  // Title
    { wch: 60 },  // Description
    { wch: 20 },  // Category
    { wch: 15 },  // Priority
    { wch: 15 },  // Status
    { wch: 40 },  // Location
    { wch: 30 },  // Reporter
    { wch: 30 },  // Assigned To
    { wch: 15 },  // Created Date
    { wch: 15 },  // Updated Date
    { wch: 15 },  // Resolved Date
    { wch: 10 },  // Votes
    { wch: 10 }   // Comments
  ];
  ws['!cols'] = colWidths;
  
  XLSX.utils.book_append_sheet(wb, ws, 'Issues');

  // Summary worksheet
  const summaryData = [
    ['Metric', 'Value', 'Percentage'],
    ['Total Issues', issues.length, '100%'],
    ['Resolved', issues.filter(i => i.status === 'resolved').length, `${((issues.filter(i => i.status === 'resolved').length / issues.length) * 100).toFixed(1)}%`],
    ['In Progress', issues.filter(i => i.status === 'in_progress').length, `${((issues.filter(i => i.status === 'in_progress').length / issues.length) * 100).toFixed(1)}%`],
    ['Pending', issues.filter(i => i.status === 'pending').length, `${((issues.filter(i => i.status === 'pending').length / issues.length) * 100).toFixed(1)}%`],
    ['', '', ''],
    ['Priority Breakdown', '', ''],
    ['Critical', issues.filter(i => i.priority === 'critical').length, `${((issues.filter(i => i.priority === 'critical').length / issues.length) * 100).toFixed(1)}%`],
    ['High', issues.filter(i => i.priority === 'high').length, `${((issues.filter(i => i.priority === 'high').length / issues.length) * 100).toFixed(1)}%`],
    ['Medium', issues.filter(i => i.priority === 'medium').length, `${((issues.filter(i => i.priority === 'medium').length / issues.length) * 100).toFixed(1)}%`],
    ['Low', issues.filter(i => i.priority === 'low').length, `${((issues.filter(i => i.priority === 'low').length / issues.length) * 100).toFixed(1)}%`],
  ];
  
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
  wsSummary['!cols'] = [{ wch: 20 }, { wch: 15 }, { wch: 15 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  // Category Analysis worksheet
  const categoryBreakdown = issues.reduce((acc: any, issue) => {
    if (!acc[issue.category]) {
      acc[issue.category] = { total: 0, resolved: 0, pending: 0, in_progress: 0 };
    }
    acc[issue.category].total++;
    acc[issue.category][issue.status]++;
    return acc;
  }, {});

  const categoryData = [
    ['Category', 'Total', 'Resolved', 'In Progress', 'Pending'],
    ...Object.entries(categoryBreakdown).map(([cat, data]: [string, any]) => [
      cat,
      data.total,
      data.resolved || 0,
      data.in_progress || 0,
      data.pending || 0
    ])
  ];

  const wsCategory = XLSX.utils.aoa_to_sheet(categoryData);
  wsCategory['!cols'] = [{ wch: 20 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, wsCategory, 'Category Analysis');

  return wb;
}

export async function fetchReportData(filters?: {
  startDate?: Date;
  endDate?: Date;
  category?: string;
  status?: string;
  priority?: string;
}): Promise<ReportData> {
  try {
    let query = supabase.from('issues').select('*');

    if (filters?.startDate) {
      query = query.gte('created_at', filters.startDate.toISOString());
    }
    if (filters?.endDate) {
      query = query.lte('created_at', filters.endDate.toISOString());
    }
    if (filters?.category) {
      query = query.eq('category', filters.category);
    }
    if (filters?.status) {
      query = query.eq('status', filters.status);
    }
    if (filters?.priority) {
      query = query.eq('priority', filters.priority);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching report data:', error);
      return { issues: [] };
    }

    return {
      issues: data || [],
      startDate: filters?.startDate,
      endDate: filters?.endDate,
      category: filters?.category,
      status: filters?.status
    };
  } catch (error) {
    console.error('Error in fetchReportData:', error);
    return { issues: [] };
  }
}