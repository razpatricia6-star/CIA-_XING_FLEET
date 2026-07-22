const db     = require('../config/database');
const PDFDoc = require('pdfkit');

function numFacture(type) {
  const prefix = type === 'devis' ? 'DEV' : type === 'recu' ? 'REC' : 'FAC';
  return `${prefix}-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`;
}

exports.getAll = async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT f.*, cl.nom as client_nom, cl.societe FROM factures f
      LEFT JOIN clients cl ON f.client_id=cl.id ORDER BY f.created_at DESC
    `);
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.create = async (req, res) => {
  try {
    const { type, client_id, mission_id, montant_ht, tva, notes, date_echeance } = req.body;
    const tva_val     = tva || 20;
    const montant_ttc = montant_ht * (1 + tva_val / 100);
    const numero      = numFacture(type || 'facture');
    const [result]    = await db.execute(`
      INSERT INTO factures (numero,type,client_id,mission_id,montant_ht,tva,montant_ttc,statut,date_emission,date_echeance,notes)
      VALUES (?,?,?,?,?,?,?,'brouillon',CURDATE(),?,?)
    `, [numero, type || 'facture', client_id || null, mission_id || null,
        montant_ht, tva_val, montant_ttc, date_echeance || null, notes || null]);
    res.status(201).json({ success: true, message: 'Facture créée', id: result.insertId, numero });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.updateStatut = async (req, res) => {
  try {
    await db.execute('UPDATE factures SET statut=? WHERE id=?', [req.body.statut, req.params.id]);
    res.json({ success: true, message: 'Statut mis à jour' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getPDF = async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT f.*, cl.nom as client_nom, cl.societe, cl.adresse as client_adresse, cl.telephone as client_tel, cl.nif, cl.stat
      FROM factures f LEFT JOIN clients cl ON f.client_id=cl.id WHERE f.id=?
    `, [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Facture non trouvée' });
    const f = rows[0];
    const doc = new PDFDoc({ margin: 50 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${f.numero}.pdf"`);
    doc.pipe(res);
    doc.fontSize(20).font('Helvetica-Bold').text('FLEET MANAGEMENT', 50, 50);
    doc.fontSize(10).font('Helvetica').text('Antananarivo, Madagascar', 50, 75);
    doc.fontSize(18).font('Helvetica-Bold').text(f.type.toUpperCase(), 400, 50, { align: 'right' });
    doc.fontSize(10).font('Helvetica').text(`N°: ${f.numero}`, 400, 75, { align: 'right' }).text(`Date: ${new Date(f.date_emission).toLocaleDateString('fr-FR')}`, 400, 90, { align: 'right' });
    doc.moveTo(50, 120).lineTo(550, 120).stroke();
    doc.fontSize(11).font('Helvetica-Bold').text('CLIENT:', 50, 135);
    doc.fontSize(10).font('Helvetica').text(f.client_nom || '—', 50, 152).text(f.societe || '', 50, 167).text(f.client_adresse || '', 50, 182);
    doc.moveTo(50, 240).lineTo(550, 240).stroke();
    doc.fontSize(10).font('Helvetica-Bold').text('Désignation', 50, 255).text('Montant', 450, 255, { align: 'right' });
    doc.moveTo(50, 272).lineTo(550, 272).stroke();
    doc.fontSize(10).font('Helvetica').text('Prestation de transport', 50, 285).text(`${parseFloat(f.montant_ht).toLocaleString('fr-FR')} Ar`, 450, 285, { align: 'right' });
    doc.moveTo(50, 310).lineTo(550, 310).stroke();
    doc.text(`Montant HT:`, 350, 325).text(`${parseFloat(f.montant_ht).toLocaleString('fr-FR')} Ar`, 450, 325, { align: 'right' });
    doc.text(`TVA (${f.tva}%):`, 350, 345).text(`${(f.montant_ht * f.tva / 100).toLocaleString('fr-FR')} Ar`, 450, 345, { align: 'right' });
    doc.fontSize(12).font('Helvetica-Bold').text('TOTAL TTC:', 350, 370).text(`${parseFloat(f.montant_ttc).toLocaleString('fr-FR')} Ar`, 450, 370, { align: 'right' });
    if (f.notes) doc.fontSize(10).font('Helvetica').text('Notes:', 50, 420).text(f.notes, 50, 437);
    doc.fontSize(9).font('Helvetica').fillColor('grey').text('Document généré automatiquement — Fleet Management', 50, 700, { align: 'center' });
    doc.end();
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};
exports.delete = async (req, res) => {
  try {
    await db.execute('DELETE FROM factures WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Facture supprimée' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};