<?php
// Configuração do clube de comida. Altera estes valores conforme o teu servidor.
return [
    // Base de dados MySQL/MariaDB (valores por defeito do XAMPP)
    'db_host' => 'localhost',
    'db_name' => 'clube_comida',
    'db_user' => 'root',
    'db_pass' => '',

    // Palavra-passe do painel /admin  (MUDA ISTO antes de pôr o site online!)
    'admin_password' => 'admin123',

    'timezone' => 'Africa/Luanda',

    // Regras das reservas (iguais às do formulário do site)
    'horas'         => ['12:30', '13:30', '19:00', '20:00', '21:00', '22:00'],
    'horas_lotadas' => ['20:00', '22:00'],
    'pessoas'       => ['1', '2', '4', '6', '8+'],
    // Minutos depois da hora marcada em que um pedido confirmado é removido
    'minutos_tolerancia' => 30,

    'dia_encerrado' => 1,   // 1 = segunda-feira ... 7 = domingo (0 para nunca encerrar)
];
