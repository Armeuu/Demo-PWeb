<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Daftar Media & Buku - FlipPlay</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
            background-color: #f3f4f6;
            color: #1f2937;
            padding: 32px 16px;
        }
        .container {
            max-width: 1100px;
            margin: 0 auto;
            background: #ffffff;
            border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);
            padding: 28px;
        }
        .header {
            display: flex;
            flex-wrap: wrap;
            justify-content: space-between;
            align-items: center;
            gap: 16px;
            margin-bottom: 24px;
            padding-bottom: 16px;
            border-bottom: 1px solid #e5e7eb;
        }
        .header h1 {
            font-size: 1.5rem;
            color: #111827;
        }
        .header p {
            font-size: 0.9rem;
            color: #6b7280;
            margin-top: 4px;
        }
        .filter-form {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            align-items: center;
        }
        .filter-form input,
        .filter-form select {
            padding: 8px 12px;
            border: 1px solid #d1d5db;
            border-radius: 8px;
            font-size: 0.9rem;
            outline: none;
        }
        .filter-form input:focus,
        .filter-form select:focus {
            border-color: #2563eb;
        }
        .btn {
            display: inline-block;
            padding: 8px 14px;
            border-radius: 8px;
            font-size: 0.85rem;
            font-weight: 600;
            text-decoration: none;
            border: none;
            cursor: pointer;
            transition: background 0.15s ease;
        }
        .btn-primary {
            background-color: #2563eb;
            color: #ffffff;
        }
        .btn-primary:hover {
            background-color: #1d4ed8;
        }
        .btn-secondary {
            background-color: #e5e7eb;
            color: #374151;
        }
        .btn-secondary:hover {
            background-color: #d1d5db;
        }
        .table-wrapper {
            overflow-x: auto;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            font-size: 0.92rem;
        }
        thead th {
            background-color: #f9fafb;
            color: #4b5563;
            font-weight: 600;
            text-transform: uppercase;
            font-size: 0.75rem;
            letter-spacing: 0.05em;
            text-align: left;
            padding: 12px 14px;
            border-bottom: 2px solid #e5e7eb;
        }
        tbody td {
            padding: 14px;
            border-bottom: 1px solid #f3f4f6;
            vertical-align: middle;
        }
        tbody tr:hover {
            background-color: #f9fafb;
        }
        .badge {
            display: inline-block;
            padding: 4px 10px;
            border-radius: 9999px;
            font-size: 0.75rem;
            font-weight: 600;
        }
        .badge-anime { background: #dbeafe; color: #1e40af; }
        .badge-manga { background: #fef3c7; color: #92400e; }
        .badge-drama { background: #fce7f3; color: #9d174d; }
        .badge-status { background: #d1fae5; color: #065f46; }
        .thumb {
            width: 48px;
            height: 64px;
            object-fit: cover;
            border-radius: 6px;
            border: 1px solid #e5e7eb;
        }
        .muted {
            color: #9ca3af;
            font-style: italic;
            font-size: 0.85rem;
        }
        .empty-state {
            text-align: center;
            padding: 40px 16px;
            color: #6b7280;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div>
                <h1>Daftar Katalog FlipPlay</h1>
                <p>Menampilkan seluruh data media yang tersimpan di database (menggunakan <code>MediaResource</code>)</p>
            </div>

            <form method="GET" action="{{ route('books.index') }}" class="filter-form">
                <input type="text" name="search" value="{{ $search }}" placeholder="Cari judul...">
                <select name="tipe">
                    <option value="">Semua Tipe</option>
                    <option value="Anime" {{ $tipe === 'Anime' ? 'selected' : '' }}>Anime</option>
                    <option value="Manga" {{ $tipe === 'Manga' ? 'selected' : '' }}>Manga</option>
                    <option value="Drama" {{ $tipe === 'Drama' ? 'selected' : '' }}>Drama</option>
                </select>
                <button type="submit" class="btn btn-primary">Filter</button>
                @if($search || $tipe)
                    <a href="{{ route('books.index') }}" class="btn btn-secondary">Reset</a>
                @endif
            </form>
        </div>

        <div class="table-wrapper">
            <table>
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Thumbnail</th>
                        <th>Judul</th>
                        <th>Tipe</th>
                        <th>Rating & Tahun</th>
                        <th>Status</th>
                        <th>Detail</th>
                        <th>File</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($items as $item)
                        <tr>
                            <td>{{ $item['id'] }}</td>
                            <td>
                                @if(!empty($item['file_url']))
                                    <img src="{{ $item['file_url'] }}" alt="{{ $item['judul'] }}" class="thumb">
                                @else
                                    <span class="muted">-</span>
                                @endif
                            </td>
                            <td>
                                <strong>{{ $item['judul'] }}</strong>
                                @if(!empty($item['genre']))
                                    <div class="muted" style="font-style: normal; margin-top: 2px;">{{ $item['genre'] }}</div>
                                @endif
                            </td>
                            <td>
                                @php
                                    $tipeClass = match($item['tipe']) {
                                        'Anime' => 'badge-anime',
                                        'Manga' => 'badge-manga',
                                        'Drama' => 'badge-drama',
                                        default => 'badge-status',
                                    };
                                @endphp
                                <span class="badge {{ $tipeClass }}">{{ $item['tipe'] }}</span>
                            </td>
                            <td>
                                ⭐ {{ $item['rating'] ?? 0 }} / 10
                                <div class="muted" style="font-style: normal;">Tahun {{ $item['tahun'] }}</div>
                            </td>
                            <td>
                                <span class="badge badge-status">{{ $item['status'] }}</span>
                            </td>
                            <td>
                                @if($item['tipe'] === 'Anime')
                                    {{ $item['episode'] ?? '-' }} Eps &middot; {{ $item['studio'] ?? '-' }}
                                @elseif($item['tipe'] === 'Manga')
                                    {{ $item['chapter'] ?? '-' }} Ch &middot; {{ $item['penulis'] ?? '-' }}
                                @elseif($item['tipe'] === 'Drama')
                                    {{ $item['episode'] ?? '-' }} Eps &middot; {{ $item['network'] ?? '-' }}
                                @else
                                    -
                                @endif
                            </td>
                            <td>
                                @if(!empty($item['file_url']))
                                    <a href="{{ $item['file_url'] }}" target="_blank" class="btn btn-primary">Buka File</a>
                                @else
                                    <span class="muted">Tidak ada</span>
                                @endif
                            </td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="8" class="empty-state">
                                Belum ada data media yang ditemukan.
                            </td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
        </div>
    </div>
</body>
</html>
