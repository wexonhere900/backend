import { Client } from 'discord.js-selfbot-v13';
import { joinVoiceChannel } from '@discordjs/voice';

// Aktif client'ları sakla
const activeClients = [];
let sessionStats = {
    total: 0,
    connected: 0,
    failed: 0,
    logs: [],
    running: false
};

const wait = ms => new Promise(r => setTimeout(r, ms));
const rand = (min, max) => Math.floor(min + Math.random() * (max - min));

function addLog(type, message) {
    const entry = {
        type, // 'success' | 'error' | 'info' | 'warn'
        message,
        time: new Date().toISOString()
    };
    sessionStats.logs.unshift(entry);
    // Son 200 log'u sakla
    if (sessionStats.logs.length > 200) sessionStats.logs.pop();
    console.log(`[${type.toUpperCase()}] ${message}`);
}

export async function joinSession({ tokens, guildId, channelId, mute = false, deaf = true }) {
    // Önceki oturumu temizle
    await disconnectAll();

    sessionStats = {
        total: tokens.length,
        connected: 0,
        failed: 0,
        logs: [],
        running: true
    };

    addLog('info', `🚀 Oturum başladı — ${tokens.length} token, Guild: ${guildId}, Kanal: ${channelId}`);

    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];

        const delay = rand(1200, 2800);
        addLog('info', `⏳ [${i + 1}/${tokens.length}] ${delay}ms bekleniyor...`);
        await wait(delay);

        const client = new Client({
            checkUpdate: false,
            failIfNotExists: false,
            partials: ['MESSAGE', 'CHANNEL', 'REACTION', 'USER'],
            ws: { properties: { $browser: 'Discord Client' } }
        });

        activeClients.push(client);

        try {
            await client.login(token);
            addLog('success', `✅ [${i + 1}] Giriş başarılı → ${client.user.tag}`);
        } catch (e) {
            addLog('error', `❌ [${i + 1}] Giriş başarısız → ${e.message}`);
            sessionStats.failed++;
            continue;
        }

        client.once('ready', async () => {
            try {
                addLog('info', `🟢 [${client.user.tag}] Hazır`);

                const guild = await client.guilds.fetch(guildId).catch(() => null);
                if (!guild) {
                    addLog('error', `[${client.user.tag}] Sunucu bulunamadı: ${guildId}`);
                    sessionStats.failed++;
                    return;
                }

                const channel = await guild.channels.fetch(channelId).catch(() => null);
                if (!channel) {
                    addLog('error', `[${client.user.tag}] Kanal bulunamadı: ${channelId}`);
                    sessionStats.failed++;
                    return;
                }

                joinVoiceChannel({
                    channelId: channel.id,
                    guildId: guild.id,
                    adapterCreator: guild.voiceAdapterCreator,
                    group: client.user.id,
                    selfMute: mute,
                    selfDeaf: deaf,
                    selfVideo: false
                });

                sessionStats.connected++;
                addLog('success', `🎧 [${client.user.tag}] → ${channel.name} kanalına katıldı`);

            } catch (e) {
                addLog('error', `[${client.user.tag}] Ready hatası → ${e.message}`);
                sessionStats.failed++;
            }
        });

        client.on('error', e => {
            addLog('error', `[${client.user?.tag || 'Bilinmeyen'}] Hata → ${e.message}`);
        });

        client.on('disconnect', () => {
            addLog('warn', `[${client.user?.tag || 'Bilinmeyen'}] Bağlantı kesildi`);
            if (sessionStats.connected > 0) sessionStats.connected--;
        });
    }

    addLog('info', `✔️ Tüm tokenler işlendi`);
}

export async function disconnectAll() {
    if (activeClients.length === 0) return;

    addLog('info', `🔌 ${activeClients.length} bağlantı kapatılıyor...`);

    for (const client of activeClients) {
        try {
            client.destroy();
        } catch {}
    }

    activeClients.length = 0;
    sessionStats.running = false;
    sessionStats.connected = 0;
    addLog('info', '🛑 Tüm bağlantılar kesildi');
}

export function getStatus() {
    return {
        running: sessionStats.running,
        total: sessionStats.total,
        connected: sessionStats.connected,
        failed: sessionStats.failed,
        logs: sessionStats.logs
    };
}
