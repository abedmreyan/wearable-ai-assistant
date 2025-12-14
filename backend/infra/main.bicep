// Azure Bicep Template for Wearable AI Assistant Backend
// Deploy with: az deployment group create --resource-group <rg-name> --template-file main.bicep

@description('The name prefix for all resources')
param projectName string = 'wearableai'

@description('The Azure region for deployment')
param location string = resourceGroup().location

@description('The SKU for the App Service Plan (Y1 = Consumption/Free)')
@allowed(['Y1', 'B1', 'B2', 'S1', 'S2', 'P1v2', 'P2v2'])
param appServiceSku string = 'Y1'

@description('The SKU for Cosmos DB')
@allowed(['Free', 'Serverless', 'Provisioned'])
param cosmosDbSku string = 'Serverless'

// Variables
var functionAppName = '${projectName}-func-${uniqueString(resourceGroup().id)}'
var storageAccountName = '${projectName}${uniqueString(resourceGroup().id)}'
var appServicePlanName = '${projectName}-plan'
var cosmosDbAccountName = '${projectName}-cosmos'
var speechServiceName = '${projectName}-speech'
var openAiServiceName = '${projectName}-openai'
var appInsightsName = '${projectName}-insights'

// Storage Account for audio files and function app
resource storageAccount 'Microsoft.Storage/storageAccounts@2023-01-01' = {
  name: take(replace(storageAccountName, '-', ''), 24)
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    accessTier: 'Hot'
  }
}

// Blob container for audio uploads
resource audioContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-01-01' = {
  name: '${storageAccount.name}/default/audio-uploads'
  properties: {
    publicAccess: 'None'
  }
}

// Application Insights for monitoring
resource appInsights 'Microsoft.Insights/components@2020-02-02' = {
  name: appInsightsName
  location: location
  kind: 'web'
  properties: {
    Application_Type: 'web'
    Request_Source: 'rest'
  }
}

// App Service Plan for Functions (Consumption plan for free tier)
resource appServicePlan 'Microsoft.Web/serverfarms@2023-01-01' = {
  name: appServicePlanName
  location: location
  sku: {
    name: appServiceSku
    tier: appServiceSku == 'Y1' ? 'Dynamic' : 'Basic'
  }
  properties: {
    reserved: true // Linux
  }
}

// Function App
resource functionApp 'Microsoft.Web/sites@2023-01-01' = {
  name: functionAppName
  location: location
  kind: 'functionapp,linux'
  properties: {
    serverFarmId: appServicePlan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'Node|18'
      cors: {
        allowedOrigins: ['*']
      }
      appSettings: [
        {
          name: 'AzureWebJobsStorage'
          value: 'DefaultEndpointsProtocol=https;AccountName=${storageAccount.name};AccountKey=${storageAccount.listKeys().keys[0].value}'
        }
        {
          name: 'FUNCTIONS_EXTENSION_VERSION'
          value: '~4'
        }
        {
          name: 'FUNCTIONS_WORKER_RUNTIME'
          value: 'node'
        }
        {
          name: 'APPINSIGHTS_INSTRUMENTATIONKEY'
          value: appInsights.properties.InstrumentationKey
        }
        {
          name: 'COSMOS_ENDPOINT'
          value: cosmosDbAccount.properties.documentEndpoint
        }
        {
          name: 'COSMOS_KEY'
          value: cosmosDbAccount.listKeys().primaryMasterKey
        }
        {
          name: 'SPEECH_KEY'
          value: speechService.listKeys().key1
        }
        {
          name: 'SPEECH_REGION'
          value: location
        }
        {
          name: 'SPEAKER_ENDPOINT'
          value: 'https://${location}.api.cognitive.microsoft.com/'
        }
        {
          name: 'SPEAKER_KEY'
          value: speechService.listKeys().key1
        }
        {
          name: 'OPENAI_ENDPOINT'
          value: openAiService.properties.endpoint
        }
        {
          name: 'OPENAI_KEY'
          value: openAiService.listKeys().key1
        }
        {
          name: 'OPENAI_DEPLOYMENT'
          value: 'gpt-4o'
        }
      ]
    }
  }
}

// Cosmos DB Account
resource cosmosDbAccount 'Microsoft.DocumentDB/databaseAccounts@2023-11-15' = {
  name: cosmosDbAccountName
  location: location
  kind: 'GlobalDocumentDB'
  properties: {
    databaseAccountOfferType: 'Standard'
    consistencyPolicy: {
      defaultConsistencyLevel: 'Session'
    }
    locations: [
      {
        locationName: location
        failoverPriority: 0
        isZoneRedundant: false
      }
    ]
    capabilities: cosmosDbSku == 'Serverless' ? [
      {
        name: 'EnableServerless'
      }
    ] : []
  }
}

// Cosmos DB Database
resource cosmosDatabase 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases@2023-11-15' = {
  parent: cosmosDbAccount
  name: 'wearable-ai'
  properties: {
    resource: {
      id: 'wearable-ai'
    }
  }
}

// Cosmos DB Containers
resource interactionsContainer 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2023-11-15' = {
  parent: cosmosDatabase
  name: 'interactions'
  properties: {
    resource: {
      id: 'interactions'
      partitionKey: {
        paths: ['/userId']
        kind: 'Hash'
      }
      indexingPolicy: {
        indexingMode: 'consistent'
        automatic: true
      }
    }
  }
}

resource speakersContainer 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2023-11-15' = {
  parent: cosmosDatabase
  name: 'speakers'
  properties: {
    resource: {
      id: 'speakers'
      partitionKey: {
        paths: ['/userId']
        kind: 'Hash'
      }
    }
  }
}

resource webhooksContainer 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2023-11-15' = {
  parent: cosmosDatabase
  name: 'webhooks'
  properties: {
    resource: {
      id: 'webhooks'
      partitionKey: {
        paths: ['/userId']
        kind: 'Hash'
      }
    }
  }
}

// Azure Cognitive Services - Speech
resource speechService 'Microsoft.CognitiveServices/accounts@2023-05-01' = {
  name: speechServiceName
  location: location
  kind: 'SpeechServices'
  sku: {
    name: 'S0'
  }
  properties: {
    publicNetworkAccess: 'Enabled'
  }
}

// Azure OpenAI Service
resource openAiService 'Microsoft.CognitiveServices/accounts@2023-05-01' = {
  name: openAiServiceName
  location: location
  kind: 'OpenAI'
  sku: {
    name: 'S0'
  }
  properties: {
    publicNetworkAccess: 'Enabled'
  }
}

// OpenAI GPT-4o Deployment (using latest available model)
resource gpt4Deployment 'Microsoft.CognitiveServices/accounts/deployments@2023-05-01' = {
  parent: openAiService
  name: 'gpt-4o'
  sku: {
    name: 'Standard'
    capacity: 10
  }
  properties: {
    model: {
      format: 'OpenAI'
      name: 'gpt-4o'
      version: '2024-08-06'
    }
  }
}

// Outputs
output functionAppUrl string = 'https://${functionApp.properties.defaultHostName}'
output storageAccountName string = storageAccount.name
output cosmosDbEndpoint string = cosmosDbAccount.properties.documentEndpoint
output speechEndpoint string = 'https://${location}.api.cognitive.microsoft.com/'
output openAiEndpoint string = openAiService.properties.endpoint

