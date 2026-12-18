import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  TransactWriteCommand,
  TransactWriteCommandInput,
} from '@aws-sdk/lib-dynamodb';
import { config } from '../config/env.js';

/**
 * AWS DynamoDB SDK v3 adapter for production AWS deployment.
 * Mirrors the conditional write and TransactWriteItems contracts documented in DATABASE_DESIGN.md.
 */
export class DynamoDbAdapter {
  private readonly docClient: DynamoDBDocumentClient;
  private readonly tableName: string;

  constructor() {
    const client = new DynamoDBClient({ region: config.awsRegion });
    this.docClient = DynamoDBDocumentClient.from(client, {
      marshallOptions: { removeUndefinedValues: true },
    });
    this.tableName = config.dynamoTableName;
  }

  async getItem<T>(pk: string, sk: string): Promise<T | null> {
    const res = await this.docClient.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { PK: pk, SK: sk },
      })
    );
    return (res.Item as T) ?? null;
  }

  async transactWrite(items: NonNullable<TransactWriteCommandInput['TransactItems']>): Promise<void> {
    await this.docClient.send(
      new TransactWriteCommand({
        TransactItems: items,
      })
    );
  }

  buildInventoryDecrementItem(listingId: string, quantity: number, expectedVersion: number) {
    return {
      Update: {
        TableName: this.tableName,
        Key: { PK: `LISTING#${listingId}`, SK: 'METADATA' },
        UpdateExpression:
          'SET availableQuantity = availableQuantity - :qty, soldQuantity = soldQuantity + :qty, version = version + :one, updatedAt = :now',
        ConditionExpression:
          'availableQuantity >= :qty AND #status = :active AND version = :expectedVersion',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: {
          ':qty': quantity,
          ':one': 1,
          ':active': 'ACTIVE',
          ':expectedVersion': expectedVersion,
          ':now': new Date().toISOString(),
        },
      },
    };
  }

  /**
   * Geohash spatial GSI projection contract for DynamoDB geospatial queries (GSI_GEO).
   * Orders coordinates as GeoJSON [longitude, latitude] and partitions by geohash prefix.
   */
  buildGeohashIndexAttributes(
    entityType: 'RESTAURANT' | 'LISTING' | 'FESTIVAL' | 'NGO' | 'FOOD_REQUEST',
    entityId: string,
    geohash: string,
    lat: number,
    lng: number
  ) {
    return {
      GSI_GEO_PK: `GEO#${entityType}#${geohash.slice(0, 4)}`,
      GSI_GEO_SK: `${geohash}#${entityId}`,
      geoPoint: {
        type: 'Point' as const,
        coordinates: [lng, lat] as [number, number],
      },
    };
  }
}
