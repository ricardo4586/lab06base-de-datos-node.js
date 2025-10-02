// index.js

// Importa dotenv para cargar las variables de entorno desde el archivo .env
require("dotenv").config(); 

const mongoose = require("mongoose");

// Se asume que MONGO_URI está definida en el archivo .env
const uri = process.env.MONGO_URI;

// -----------------------------------------------------------
// CONEXIÓN A LA BASE DE DATOS
// -----------------------------------------------------------

async function connectDB() {
  try {
    await mongoose.connect(uri);
    console.log(" Conexión a MongoDB establecida.");
  } catch (error) {
    console.error(" Error al conectar a MongoDB:", error);
    process.exit(1);
  }
}

// -----------------------------------------------------------
// ESQUEMAS Y MODELOS DE MONGOOSE
// -----------------------------------------------------------

// Esquema de Producto
const ProductoSchema = new mongoose.Schema({
  nombre: String,
  precio: Number,
  stock: Number,
});
const Producto = mongoose.model("Producto", ProductoSchema);

// Esquema de Cliente
const ClienteSchema = new mongoose.Schema({
  nombre: String,
  correo: String,
  ciudad: String,
  edad: Number,
});
const Cliente = mongoose.model("Cliente", ClienteSchema);

// Esquema de Pedido
const PedidoSchema = new mongoose.Schema({
  fecha: { type: Date, default: Date.now },
  idCliente: { type: mongoose.Schema.Types.ObjectId, ref: 'Cliente' },
  productos: [{
    idProducto: { type: mongoose.Schema.Types.ObjectId, ref: 'Producto' },
    cantidad: Number,
    precioUnitario: Number,
  }],
});
const Pedido = mongoose.model("Pedido", PedidoSchema);

// -----------------------------------------------------------
// INSERCIÓN DE DATOS DE PRUEBA
// -----------------------------------------------------------

async function insertarDatosDePrueba() {
  await connectDB();
  console.log("--- Insertando datos de prueba ---");

  // Limpiar colecciones para evitar duplicados
  await Promise.all([
    Cliente.deleteMany({}),
    Producto.deleteMany({}),
    Pedido.deleteMany({})
  ]);

  // 1. Insertar Clientes
  const clientes = await Cliente.insertMany([
    { nombre: "Ana García", correo: "ana@email.com", ciudad: "Arequipa", edad: 28 },
    { nombre: "Luis Perez", correo: "luis@email.com", ciudad: "Lima", edad: 35 },
    { nombre: "Carlos Soto", correo: "carlos@email.com", ciudad: "Arequipa", edad: 42 },
    { nombre: "Maria Lopez", correo: "maria@email.com", ciudad: "Cusco", edad: 25 },
    { nombre: "Pedro Reyes", correo: "pedro@email.com", ciudad: "Arequipa", edad: 31 },
    { nombre: "Juan Morales", correo: "juan@email.com", ciudad: "Lima", edad: 38 }
  ]);
  console.log("✅ 6 clientes insertados.");

  // 2. Insertar Productos
  const productos = await Producto.insertMany([
    { nombre: "Laptop", precio: 1200, stock: 10 },
    { nombre: "Teclado Mecanico", precio: 80, stock: 3 }, // Stock crítico
    { nombre: "Monitor 27'", precio: 250, stock: 15 },
    { nombre: "Mouse Inalambrico", precio: 30, stock: 2 }, // Stock crítico
    { nombre: "Auriculares Gaming", precio: 75, stock: 8 },
  ]);
  console.log("✅ 5 productos insertados.");

  // 3. Insertar Pedidos
  await Pedido.insertMany([
    // Pedido 1 (Ana) - Cliente frecuente #1
    {
      idCliente: clientes[0]._id,
      productos: [
        { idProducto: productos[0]._id, cantidad: 1, precioUnitario: productos[0].precio },
        { idProducto: productos[2]._id, cantidad: 1, precioUnitario: productos[2].precio }
      ]
    },
    // Pedido 2 (Ana) - Cliente frecuente #2
    {
      idCliente: clientes[0]._id,
      productos: [
        { idProducto: productos[1]._id, cantidad: 1, precioUnitario: productos[1].precio },
      ]
    },
    // Pedido 3 (Carlos)
    {
      idCliente: clientes[2]._id,
      productos: [
        { idProducto: productos[3]._id, cantidad: 2, precioUnitario: productos[3].precio },
        { idProducto: productos[4]._id, cantidad: 1, precioUnitario: productos[4].precio }
      ]
    }
  ]);
  console.log("✅ 3 pedidos insertados.");
}

// -----------------------------------------------------------
// CONSULTAS CON LÓGICA DE NEGOCIO
// -----------------------------------------------------------

// 1. Clientes Frecuentes: han hecho al menos 2 pedidos
async function clientesFrecuentes() {
  await connectDB();
  console.log("--- Clientes Frecuentes (más de 1 pedido) ---");

  const clientes = await Pedido.aggregate([
    // Agrupa por idCliente para contar los pedidos de cada cliente
    { $group: { _id: "$idCliente", totalPedidos: { $sum: 1 } } },
    // Filtra los que tienen más de 1 pedido
    { $match: { totalPedidos: { $gt: 1 } } },
    // Busca la información del cliente usando el id
    {
      $lookup: {
        from: 'clientes', // Colección a unir
        localField: '_id',
        foreignField: '_id',
        as: 'clienteInfo'
      }
    },
    // Despliega el campo clienteInfo
    { $unwind: "$clienteInfo" }
  ]);

  if (clientes.length === 0) {
    console.log("No se encontraron clientes frecuentes.");
  } else {
    clientes.forEach(c => console.log(`- ${c.clienteInfo.nombre} ha realizado ${c.totalPedidos} pedido(s).`));
  }
}

// 2. Stock Crítico: productos con stock menor a 5
async function stockCritico() {
  await connectDB();
  console.log("--- Productos con Stock Crítico (menor a 5) ---");

  const productos = await Producto.find({ stock: { $lt: 5 } }).select("nombre stock -_id");

  if (productos.length === 0) {
    console.log("No hay productos con stock crítico.");
  } else {
    productos.forEach(p => console.log(`- ${p.nombre}: ${p.stock} unidades.`));
  }
}

// 3. Pedidos por Ciudad: dado el nombre de una ciudad
async function pedidosPorCiudad(ciudad) {
  await connectDB();
  console.log(`--- Pedidos de clientes en ${ciudad} ---`);

  const pedidos = await Pedido.aggregate([
    // Unir la colección de Pedidos con la de Clientes
    {
      $lookup: {
        from: 'clientes',
        localField: 'idCliente',
        foreignField: '_id',
        as: 'cliente'
      }
    },
    { $unwind: "$cliente" },
    // Filtrar por la ciudad del cliente
    { $match: { "cliente.ciudad": ciudad } },
    // Unir con la colección de Productos para obtener los nombres
    {
      $lookup: {
        from: 'productos',
        localField: 'productos.idProducto',
        foreignField: '_id',
        as: 'productosInfo'
      }
    }
  ]);

  if (pedidos.length === 0) {
    console.log(`No se encontraron pedidos de clientes en ${ciudad}.`);
  } else {
    pedidos.forEach(p => {
      console.log(`\nPedido de ${p.cliente.nombre} (${p.cliente.correo}):`);
      p.productos.forEach(item => {
        const productoInfo = p.productosInfo.find(info => info._id.equals(item.idProducto));
        console.log(`  - ${productoInfo.nombre} (x${item.cantidad})`);
      });
    });
  }
}

// 4. Ticket Promedio: calcula el gasto promedio de un cliente
async function ticketPromedio(clienteId) {
  await connectDB();
  console.log("--- Calculando Ticket Promedio ---");

  const cliente = await Cliente.findById(clienteId);
  if (!cliente) {
    console.log("Cliente no encontrado.");
    return;
  }

  const resultado = await Pedido.aggregate([
    { $match: { idCliente: cliente._id } },
    // Calcular el subtotal por producto y el total del pedido
    {
      $addFields: {
        totalPedido: {
          $sum: {
            $map: {
              input: "$productos",
              as: "prod",
              in: { $multiply: ["$$prod.cantidad", "$$prod.precioUnitario"] }
            }
          }
        }
      }
    },
    // Calcular el promedio de los totales de pedidos
    { $group: { _id: null, ticketPromedio: { $avg: "$totalPedido" } } }
  ]);

  const promedio = resultado.length > 0 ? resultado[0].ticketPromedio.toFixed(2) : 0;
  console.log(`El gasto promedio de ${cliente.nombre} es: $${promedio}.`);
}

// Función para listar clientes con sus IDs
async function listarClientes() {
  await connectDB();
  console.log("--- LISTA DE CLIENTES ---");

  const clientes = await Cliente.find(); // Se eliminó .select() para obtener todos los campos

  if (clientes.length === 0) {
    console.log("No se encontraron clientes. Asegúrate de haber ejecutado 'node index.js insertar' primero.");
  } else {
    clientes.forEach(c => {
      console.log(`\n- Nombre: ${c.nombre}`);
      console.log(`  - Correo: ${c.correo}`);
      console.log(`  - Ciudad: ${c.ciudad}`);
      console.log(`  - Edad: ${c.edad}`);
      console.log(`  - ID: ${c._id}`);
    });
  }
}

// -----------------------------------------------------------
// ACTUALIZACIONES Y CONTROL DE STOCK
// -----------------------------------------------------------

async function registrarNuevoPedido(clienteId, productosComprados) {
  await connectDB();
  console.log("--- Registrando Nuevo Pedido ---");

  // Transacción para garantizar que las operaciones se completan o se revierten
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // 1. Validar el stock y descontar
    for (const item of productosComprados) {
      const producto = await Producto.findById(item.idProducto).session(session);
      if (!producto) {
        throw new Error(`Producto con ID ${item.idProducto} no encontrado.`);
      }
      if (producto.stock < item.cantidad) {
        throw new Error(`Stock insuficiente para el producto ${producto.nombre}. Cantidad disponible: ${producto.stock}.`);
      }
      
      // Descontar stock
      producto.stock -= item.cantidad;
      await producto.save({ session });
    }

    // 2. Crear y guardar el nuevo pedido
    const pedido = new Pedido({
      idCliente: clienteId,
      productos: productosComprados
    });
    await pedido.save({ session });
    console.log("✅ Pedido registrado con éxito.");

    // 3. Confirmar la transacción
    await session.commitTransaction();
    console.log(`🛍️ Nuevo pedido creado para el cliente ${clienteId}.`);

  } catch (error) {
    // Revertir la transacción en caso de error
    await session.abortTransaction();
    console.error(`❌ Error al registrar el pedido: ${error.message}`);
  } finally {
    session.endSession();
  }
}

// Actualización masiva
async function actualizarCiudadMasiva() {
  await connectDB();
  console.log("--- Actualización masiva de clientes ---");

  const resultado = await Cliente.updateMany(
    { ciudad: "Arequipa" },
    { $set: { ciudad: "Lima" } }
  );

  console.log(`🔄 Se actualizaron ${resultado.modifiedCount} clientes de 'Arequipa' a 'Lima'.`);
}

// Función para eliminar todos los clientes
async function eliminarTodosLosClientes() {
    await connectDB();
    console.log("--- Eliminando todos los clientes ---");

    const resultado = await Cliente.deleteMany({});
    
    if (resultado.deletedCount > 0) {
        console.log(`🗑️ Se eliminaron ${resultado.deletedCount} cliente(s) exitosamente.`);
    } else {
        console.log("No se encontraron clientes para eliminar.");
    }
}

// -----------------------------------------------------------
// FUNCIÓN PRINCIPAL INTERACTIVA
// -----------------------------------------------------------

async function main() {
  const comando = process.argv[2];
  const parametro = process.argv[3]; // Para comandos que requieren un parámetro como la ciudad o un ID

  try {
    switch (comando) {
      case 'insertar':
        await insertarDatosDePrueba();
        break;
      case 'frecuentes':
        await clientesFrecuentes();
        break;
      case 'stock':
        await stockCritico();
        break;
      case 'pedidos-ciudad':
        if (!parametro) {
            console.log("Por favor, especifique una ciudad. Ejemplo: node index.js pedidos-ciudad Arequipa");
            break;
        }
        await pedidosPorCiudad(parametro);
        break;
      case 'ticket-promedio':
        if (!parametro) {
            console.log("Por favor, especifique el ID de un cliente. Ejemplo: node index.js ticket-promedio <ID>");
            break;
        }
        await ticketPromedio(parametro);
        break;
      case 'listar-clientes':
        await listarClientes();
        break;
      case 'eliminar-clientes':
        await eliminarTodosLosClientes();
        break;
      case 'nuevo-pedido':
        const clienteId = 'ID_DEL_CLIENTE_AQUI'; // Reemplaza con un ID de cliente válido
        const productosPedido = [
          { idProducto: 'ID_PRODUCTO_1_AQUI', cantidad: 1, precioUnitario: 1200 },
          { idProducto: 'ID_PRODUCTO_2_AQUI', cantidad: 2, precioUnitario: 80 }
        ];
        await registrarNuevoPedido(clienteId, productosPedido);
        console.log("\n⚠️  RECUERDA: Reemplaza los IDs de cliente y producto en el código antes de ejecutar.");
        break;
      case 'actualizar-ciudad':
        await actualizarCiudadMasiva();
        break;
      default:
        console.log("Comando no reconocido. Opciones disponibles:");
        console.log("  - insertar: Inserta los datos de prueba.");
        console.log("  - frecuentes: Muestra clientes con 2 o más pedidos.");
        console.log("  - stock: Muestra productos con stock crítico.");
        console.log("  - pedidos-ciudad <ciudad>: Muestra pedidos de una ciudad.");
        console.log("  - ticket-promedio <id_cliente>: Calcula el gasto promedio.");
        console.log("  - listar-clientes: Muestra toda la información de cada cliente (nombre, correo, etc.).");
        console.log("  - eliminar-clientes: Elimina todos los clientes de la base de datos.");
        console.log("  - nuevo-pedido: Registra un nuevo pedido (requiere editar el código).");
        console.log("  - actualizar-ciudad: Cambia la ciudad de Arequipa a Lima para todos los clientes.");
        break;
    }
  } catch (error) {
    console.error("🚨 Error fatal en la ejecución:", error);
  } finally {
    // Cierra la conexión al finalizar la tarea
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
      console.log("\n--- CONEXIÓN CERRADA ---");
    }
  }
}

// Inicia la ejecución del script
main();
