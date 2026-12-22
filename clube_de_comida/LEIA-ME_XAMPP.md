# clube de comida — versão XAMPP (PHP + MySQL)

## Testar no computador
1. Abre o **XAMPP Control Panel** e carrega em **Start** em **Apache** e em **MySQL**.
2. Copia esta pasta (`clube_de_comida`) para dentro de `htdocs`:
   - Windows: `C:\xampp\htdocs\`
   - Mac: `/Applications/XAMPP/htdocs/`  ·  Linux: `/opt/lampp/htdocs/`
3. Abre no navegador: **http://localhost/clube_de_comida/**
4. Faz uma reserva em "Reservas e Contacto" (terça a domingo, por exemplo às 19:00).
5. Vê a reserva no painel: **http://localhost/clube_de_comida/admin/**
   - Palavra-passe por defeito: `admin123` (muda em `api/config.php`).
   - No painel podes filtrar, confirmar, cancelar e exportar para Excel (CSV).

A base de dados `clube_comida` e as tabelas são criadas sozinhas na primeira utilização.
Para ver os dados "por dentro": http://localhost/phpmyadmin → base de dados `clube_comida` → tabela `reservas`.

## Se algo falhar
- **"Erro no servidor" ao reservar:** o MySQL não está ligado no XAMPP (Start no MySQL).
- **Apache não arranca:** outra aplicação está a usar a porta 80. Fecha-a ou muda a porta do Apache no XAMPP.
- **O formulário diz que não conseguiu enviar:** abriste o ficheiro `code.html` diretamente. Usa sempre o endereço `http://localhost/...`.

## Pôr online (hospedagem com cPanel)
1. No cPanel, cria uma base de dados MySQL e um utilizador, e dá-lhe todas as permissões.
2. Edita `api/config.php`: `db_host`, `db_name`, `db_user`, `db_pass` e **muda `admin_password`**.
3. Envia o conteúdo desta pasta para `public_html` (ou para uma subpasta).
4. Usa HTTPS (o painel pede palavra-passe).

## Ficheiros
- `api/config.php` — configuração e regras das reservas (horas lotadas, dia de encerramento…)
- `api/reservas.php` — recebe e valida as reservas dos formulários
- `admin/index.php` — painel de reservas

## Telefone de cada país
O campo de telefone tem uma lista de países (Angola por defeito). O cliente escolhe o país e escreve o número como é normal no seu país, e o site valida a quantidade de dígitos e guarda o número no formato internacional (ex.: `+244923456789`). Também aceita o número escrito com `+indicativo` (ex.: `+351 912 345 678`) e muda o país sozinho. Para países que não estão na lista, há a opção "Outro país".
A lista está em `reservas.js` (`window.PAISES`) e podes acrescentar países ao fim.

## Confirmação com código QR
1. O cliente faz o pedido e aceita as notificações do navegador.
2. No painel, carregas em **Confirmar**. Em poucos segundos o cliente recebe a notificação e vê o código QR, com o botão **Guardar código** (imagem PNG).
3. Quando o cliente chegar, carrega em **Ler QR com a câmara** (ou escreve os 6 dígitos e Filtrar).
4. Confere os dados e carrega em **Confirmar chegada e remover**.

Um pedido confirmado também é removido sozinho 30 minutos depois da hora marcada (muda em `minutos_tolerancia`, no `api/config.php`). A limpeza acontece quando o site ou o painel são usados. Pedidos removidos são apagados da base de dados e não ficam no histórico.

**Limites da notificação:** o cliente precisa de ter o site aberto num separador (em segundo plano pode demorar cerca de 1 minuto). Com o site fechado, o QR aparece quando voltar a abri-lo no mesmo navegador. As notificações só funcionam em `http://localhost` ou com HTTPS. Para avisar com o site fechado seria preciso Web Push.

Pedidos feitos antes desta versão não recebem notificação.
