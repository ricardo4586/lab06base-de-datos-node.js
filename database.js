require("dotenv").config();
const { MongoClient } = require("mongodb");

// 1. Obtiene la URI desde las variables de entorno
const uri = process.env.MONGO_URI; 

// 2. Crea una instancia del cliente de MongoDB
const client = new MongoClient(uri);

/**
 * Función asíncrona para conectar a la base de datos.
 * @returns {Db} La instancia de la base de datos conectada.
 */
async function connectDB() {
  try {
    // Intenta conectar el cliente
    await client.connect();
    console.log("Conectado a MongoDB");
  
    return client.db(); 
  } catch (error) {
    console.error("Error al conectar a MongoDB:", error);
   
  }
}

// Exporta la función de conexión y el objeto cliente
module.exports = { connectDB, client };