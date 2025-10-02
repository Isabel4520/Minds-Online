<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }

require __DIR__ . '/db.php';

$action = $_GET['action'] ?? '';
$input = json_decode(file_get_contents('php://input') ?: '[]', true) ?: [];

try {
  switch ($action) {
    case 'entry':
      echo json_encode(handleEntry($input));
      break;
    case 'exit':
      echo json_encode(handleExit($input));
      break;
    case 'list':
      echo json_encode(handleList());
      break;
    default:
      http_response_code(404);
      echo json_encode(['ok' => false, 'error' => 'Unknown action']);
  }
} catch (Throwable $e) {
  http_response_code(500);
  echo json_encode(['ok' => false, 'error' => $e->getMessage()]);
}

function handleEntry(array $s): array {
  $pdo = db();
  $pdo->beginTransaction();
  try {
    // Upsert owner
    $stmt = $pdo->prepare('INSERT INTO owners (document_id, full_name, contact) VALUES (?, ?, ?) 
      ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), contact = VALUES(contact)');
    $stmt->execute([$s['documento'], $s['nombre'], $s['contacto']]);

    // Upsert vehicle
    $stmt = $pdo->prepare('INSERT INTO vehicles (plate, type, owner_document_id) VALUES (?, ?, ?) 
      ON DUPLICATE KEY UPDATE type = VALUES(type), owner_document_id = VALUES(owner_document_id)');
    $stmt->execute([$s['placa'], $s['tipo'], $s['documento']]);

    // Create active session (id is AUTO_INCREMENT in DB)
    $stmt = $pdo->prepare('INSERT INTO parking_sessions (plate, entry_time) VALUES (?, ?)');
    $stmt->execute([$s['placa'], $s['entradaHora']]);

    $pdo->commit();
    return ['ok' => true];
  } catch (Throwable $e) {
    $pdo->rollBack();
    return ['ok' => false, 'error' => $e->getMessage()];
  }
}

function handleExit(array $s): array {
  $pdo = db();
  $rate = (require __DIR__ . '/config.php')['app']['rate_per_hour'] ?? 3000;

  // Find latest active session for plate
  $entry = $pdo->prepare('SELECT idparking_sessions, entry_time FROM parking_sessions 
    WHERE plate = ? AND (exit_time IS NULL OR exit_time = 0) 
    ORDER BY entry_time DESC LIMIT 1');
  $entry->execute([$s['placa']]);
  $row = $entry->fetch();
  if (!$row) return ['ok' => false, 'error' => 'No active session'];

  $start = new DateTime($row['entry_time']);
  $end = new DateTime($s['salidaHora'] ?? 'now');
  $diffHours = (int) ceil(max(0, ($end->getTimestamp() - $start->getTimestamp())) / 3600);
  if ($diffHours < 1) $diffHours = 1;
  $total = $diffHours * $rate;

  // Remove the active session as per user's requirement
  $del = $pdo->prepare('DELETE FROM parking_sessions WHERE idparking_sessions = ?');
  $del->execute([$row['idparking_sessions']]);

  return ['ok' => true, 'total_hours' => $diffHours, 'total_amount' => $total];
}

function handleList(): array {
  $pdo = db();
  $stmt = $pdo->query('SELECT ps.idparking_sessions, ps.plate, v.type, o.full_name, o.document_id, o.contact, ps.entry_time
    FROM parking_sessions ps
    JOIN vehicles v ON v.plate = ps.plate
    JOIN owners o ON o.document_id = v.owner_document_id
    WHERE ps.exit_time IS NULL OR ps.exit_time = 0
    ORDER BY ps.entry_time DESC');
  $rows = $stmt->fetchAll();
  return ['ok' => true, 'data' => $rows];
}
