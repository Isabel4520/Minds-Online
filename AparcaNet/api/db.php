<?php
declare(strict_types=1);

function db(): PDO {
  static $pdo = null;
  if ($pdo) return $pdo;

  $cfg = require __DIR__ . '/config.php';
  $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=%s', $cfg['db']['host'], $cfg['db']['port'], $cfg['db']['name'], $cfg['db']['charset']);
  $opt = [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
  ];
  $pdo = new PDO($dsn, $cfg['db']['user'], $cfg['db']['pass'], $opt);
  $pdo->exec("SET NAMES {$cfg['db']['charset']} COLLATE {$cfg['db']['collation']}");
  return $pdo;
}
