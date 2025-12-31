import asyncio
from scheduler import start_scheduler, stop_scheduler
from database import connect_to_mongo, close_mongo_connection

async def test_startup():
    print("Testing MongoDB connection...")
    try:
        await connect_to_mongo()
        print("MongoDB connected.")
    except Exception as e:
        print(f"MongoDB connection failed: {e}")
        return

    print("Testing scheduler startup...")
    try:
        start_scheduler()
        print("Scheduler started.")
        await asyncio.sleep(2)
        stop_scheduler()
        print("Scheduler stopped.")
    except Exception as e:
        print(f"Scheduler failed: {e}")
    except BaseException as e:
        print(f"CRITICAL FAILURE: {type(e).__name__}: {e}")

    await close_mongo_connection()
    print("Done.")

if __name__ == "__main__":
    asyncio.run(test_startup())
