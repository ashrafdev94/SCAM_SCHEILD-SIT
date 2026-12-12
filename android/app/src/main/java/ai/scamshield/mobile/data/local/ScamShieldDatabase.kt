package ai.scamshield.mobile.data.local

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase

@Entity(tableName = "local_events")
data class LocalEventEntity(
    @PrimaryKey val clientEventId: String,
    val eventType: String,
    val sourceApp: String?,
    val sender: String?,
    val content: String,
    val riskLevel: String = "PENDING",
    val riskScore: Double = 0.0,
    val recommendedAction: String = "",
    val synced: Boolean = false,
    val createdAtMs: Long = System.currentTimeMillis()
)

@Dao
interface LocalEventDao {
    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insert(event: LocalEventEntity)

    @Query("SELECT * FROM local_events WHERE synced = 0 ORDER BY createdAtMs ASC")
    suspend fun getPending(): List<LocalEventEntity>

    @Query("SELECT * FROM local_events ORDER BY createdAtMs DESC LIMIT 100")
    suspend fun getRecent(): List<LocalEventEntity>

    @Query("UPDATE local_events SET synced = 1, riskLevel = :level, riskScore = :score, recommendedAction = :action WHERE clientEventId = :id")
    suspend fun markSynced(id: String, level: String, score: Double, action: String)

    @Query("DELETE FROM local_events")
    suspend fun clearAll()
}

@Database(entities = [LocalEventEntity::class], version = 1, exportSchema = false)
abstract class ScamShieldDatabase : RoomDatabase() {
    abstract fun localEventDao(): LocalEventDao

    companion object {
        @Volatile
        private var INSTANCE: ScamShieldDatabase? = null

        fun get(context: Context): ScamShieldDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    ScamShieldDatabase::class.java,
                    "scamshield_mobile.db"
                ).build().also { INSTANCE = it }
            }
        }
    }
}
