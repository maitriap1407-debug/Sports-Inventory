/**
 * Client-side Utility Functions
 * Contains utility functions that don't require backend interaction
 */

/**
 * Format date
 */
export const formatDate = (timestamp) => {
  const date = new Date(timestamp);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

/**
 * Generate unique ID
 */
export const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

/**
 * Export data to PDF
 */
export const exportToPDF = (data, filename, title = 'Report') => {
  if (!data || data.length === 0) {
    alert('No data to export');
    return;
  }

  // Create a new jsPDF instance
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  // Add title
  doc.setFontSize(18);
  doc.text(title, 14, 20);

  // Add date
  doc.setFontSize(12);
  doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 30);

  // Prepare table data
  const headers = Object.keys(data[0]);
  const rows = data.map(row => headers.map(header => row[header] || ''));

  // Add table
  doc.autoTable({
    head: [headers],
    body: rows,
    startY: 40,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [22, 160, 133] }, // Primary color
    alternateRowStyles: { fillColor: [245, 245, 245] }
  });

  // Save the PDF
  doc.save(filename);
};