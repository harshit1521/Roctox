import { redis } from "../lib/redis"
import { prisma } from "../lib/prisma"
const BATCH_SIZE = 20;

async function main() {

    try {
        await redis.xgroup("orders", {
            type: "CREATE",
            group: "workers",
            id: "0",
            options: {
                MKSTREAM: true,
            },
        });
    } catch (err) {
        if (!(err instanceof Error && err.message.includes("BUSYGROUP"))) {
            throw err;
        }
    }

    console.log("[outbox] Worker started");

    while (true) {
        try {
            const events = await prisma.outboxEvent.findMany({
                where: {
                    processedAt: null,
                },
                orderBy: {
                    id: "asc",
                },
                take: BATCH_SIZE,
            });

            if (events.length === 0) {
                continue;
            }

            for (const event of events) {
                await redis.xadd("orders", "*", {
                    data: JSON.stringify(event.payload),
                });

                await prisma.outboxEvent.update({
                    where: {
                        id: event.id,
                    },
                    data: {
                        processedAt: new Date(),
                    },
                });

                console.log(
                    `[outbox] Published ${event.eventType} (${event.aggregateId})`
                );
            }
        } catch (err) {
            console.error("[outbox] Error:", err);

        }
    }
}

main()
    .catch(console.error)
    .finally(async () => {
        await prisma.$disconnect();
    });