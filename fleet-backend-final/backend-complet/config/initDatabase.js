const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function initDatabase() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await connection.query(`USE \`${process.env.DB_NAME}\``);

  // USERS
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nom VARCHAR(100) NOT NULL,
      prenom VARCHAR(100),
      email VARCHAR(150) UNIQUE NOT NULL,
      telephone VARCHAR(20),
      role ENUM('administrateur','gestionnaire','comptable','chauffeur','client') NOT NULL,
      mot_de_passe VARCHAR(255) NOT NULL,
      avatar VARCHAR(255),
      actif TINYINT(1) DEFAULT 1,
      derniere_connexion DATETIME,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  // CAMIONS
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS camions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      immatriculation VARCHAR(20) UNIQUE NOT NULL,
      marque VARCHAR(100) NOT NULL,
      modele VARCHAR(100) NOT NULL,
      annee INT,
      couleur VARCHAR(50),
      charge_maximale DECIMAL(10,2),
      kilometrage INT DEFAULT 0,
      statut ENUM('actif','en_panne','maintenance','inactif') DEFAULT 'actif',
      assurance_expiration DATE,
      visite_technique_expiration DATE,
      photo_avant VARCHAR(255),
      photo_arriere VARCHAR(255),
      photo_lateral VARCHAR(255),
      chauffeur_id INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  // CHAUFFEURS
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS chauffeurs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      nom VARCHAR(100) NOT NULL,
      prenom VARCHAR(100),
      cin VARCHAR(20) UNIQUE,
      numero_permis VARCHAR(50),
      categorie_permis VARCHAR(10),
      permis_expiration DATE,
      telephone VARCHAR(20),
      adresse TEXT,
      date_naissance DATE,
      date_recrutement DATE,
      salaire DECIMAL(10,2),
      photo VARCHAR(255),
      statut ENUM('disponible','en_mission','conge','inactif') DEFAULT 'disponible',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  // CLIENTS
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS clients (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT,
      nom VARCHAR(100) NOT NULL,
      societe VARCHAR(150),
      telephone VARCHAR(20),
      email VARCHAR(150),
      adresse TEXT,
      nif VARCHAR(50),
      stat VARCHAR(50),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  // GPS POSITIONS
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS gps_positions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      camion_id INT NOT NULL,
      latitude DECIMAL(10,8) NOT NULL,
      longitude DECIMAL(11,8) NOT NULL,
      vitesse DECIMAL(5,2) DEFAULT 0,
      direction INT DEFAULT 0,
      altitude DECIMAL(8,2),
      statut ENUM('en_route','arret','hors_ligne') DEFAULT 'en_route',
      adresse VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_camion_date (camion_id, created_at)
    )
  `);

  // GPS SNAPSHOTS (toutes les 3h)
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS gps_snapshots (
      id INT AUTO_INCREMENT PRIMARY KEY,
      camion_id INT NOT NULL,
      immatriculation VARCHAR(20),
      latitude DECIMAL(10,8) NOT NULL,
      longitude DECIMAL(11,8) NOT NULL,
      vitesse DECIMAL(5,2) DEFAULT 0,
      statut ENUM('en_route','arret','hors_ligne') DEFAULT 'hors_ligne',
      adresse VARCHAR(255),
      snapshot_at DATETIME NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_date (snapshot_at),
      INDEX idx_camion (camion_id),
      INDEX idx_camion_date (camion_id, snapshot_at)
    )
  `);

  // MISSIONS
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS missions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      reference VARCHAR(50) UNIQUE,
      camion_id INT,
      chauffeur_id INT,
      client_id INT,
      depart_adresse VARCHAR(255),
      depart_lat DECIMAL(10,8),
      depart_lng DECIMAL(11,8),
      destination_adresse VARCHAR(255),
      destination_lat DECIMAL(10,8),
      destination_lng DECIMAL(11,8),
      date_depart DATETIME,
      date_arrivee_prevue DATETIME,
      date_arrivee_reelle DATETIME,
      distance_km DECIMAL(8,2),
      description TEXT,
      statut ENUM('planifie','en_cours','termine','annule') DEFAULT 'planifie',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  // CATÉGORIES DÉPENSES (dynamique)
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS categories_depenses (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nom VARCHAR(50) UNIQUE NOT NULL,
      couleur VARCHAR(20) DEFAULT '#8B95A3',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const defaultCategories = [
    ['carburant','#FF8A3D'],['entretien','#4FA3FF'],['pneus','#9B7DE0'],
    ['reparation','#FF5C5C'],['assurance','#3DDC97'],['taxes','#E0C24F'],
    ['salaire','#5FD3D3'],['peage','#E08FC0'],['lavage','#7EC8E3'],
    ['pieces_detachees','#C8A97E'],['autre','#8B95A3'],
  ];
  for (const [nom, couleur] of defaultCategories) {
    await connection.execute('INSERT IGNORE INTO categories_depenses (nom, couleur) VALUES (?, ?)', [nom, couleur]);
  }

  // DÉPENSES
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS depenses (
      id INT AUTO_INCREMENT PRIMARY KEY,
      camion_id INT,
      chauffeur_id INT,
      categorie VARCHAR(50) NOT NULL,
      montant DECIMAL(12,2) NOT NULL,
      description TEXT,
      justificatif VARCHAR(255),
      date_depense DATE NOT NULL,
      created_by INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // CARBURANTS
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS carburants (
      id INT AUTO_INCREMENT PRIMARY KEY,
      camion_id INT NOT NULL,
      chauffeur_id INT,
      station VARCHAR(100),
      litres DECIMAL(8,2) NOT NULL,
      prix_litre DECIMAL(8,2) NOT NULL,
      montant DECIMAL(10,2) NOT NULL,
      kilometrage_actuel INT,
      date_plein DATE NOT NULL,
      justificatif VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // REVENUS
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS revenus (
      id INT AUTO_INCREMENT PRIMARY KEY,
      mission_id INT,
      client_id INT,
      montant_facture DECIMAL(12,2) NOT NULL,
      montant_paye DECIMAL(12,2) DEFAULT 0,
      solde DECIMAL(12,2),
      date_revenu DATE NOT NULL,
      description TEXT,
      statut ENUM('en_attente','partiel','paye','annule') DEFAULT 'en_attente',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // FACTURES
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS factures (
      id INT AUTO_INCREMENT PRIMARY KEY,
      numero VARCHAR(50) UNIQUE,
      type ENUM('devis','facture','recu') DEFAULT 'facture',
      client_id INT,
      mission_id INT,
      montant_ht DECIMAL(12,2),
      tva DECIMAL(5,2) DEFAULT 20,
      montant_ttc DECIMAL(12,2),
      statut ENUM('brouillon','envoye','paye','annule') DEFAULT 'brouillon',
      date_emission DATE,
      date_echeance DATE,
      notes TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // MAINTENANCES
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS maintenances (
      id INT AUTO_INCREMENT PRIMARY KEY,
      camion_id INT NOT NULL,
      type ENUM('vidange','pneus','revision','freins','autre') NOT NULL,
      description TEXT,
      cout DECIMAL(10,2),
      kilometrage INT,
      date_maintenance DATE NOT NULL,
      prochaine_maintenance DATE,
      prochain_km INT,
      statut ENUM('planifie','effectue','annule') DEFAULT 'planifie',
      prestataire VARCHAR(100),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // ALERTES
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS alertes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      camion_id INT,
      chauffeur_id INT,
      type ENUM('exces_vitesse','zone_interdite','maintenance','assurance','carburant','accident') NOT NULL,
      message TEXT,
      valeur DECIMAL(10,2),
      lu TINYINT(1) DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // INFRACTIONS
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS infractions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      chauffeur_id INT NOT NULL,
      camion_id INT,
      type VARCHAR(100),
      description TEXT,
      montant_amende DECIMAL(10,2),
      date_infraction DATE,
      lieu VARCHAR(255),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Admin par défaut
  const hashedPassword = await bcrypt.hash('Admin@1234', 10);
  await connection.execute(`
    INSERT IGNORE INTO users (nom, prenom, email, telephone, role, mot_de_passe)
    VALUES ('Administrateur', 'Système', 'admin@fleet.mg', '+261300000000', 'administrateur', ?)
  `, [hashedPassword]);

  console.log('✅ Base de données initialisée avec succès!');
  console.log('👤 Admin: admin@fleet.mg / Admin@1234');
  await connection.end();
}

initDatabase().catch(console.error);
