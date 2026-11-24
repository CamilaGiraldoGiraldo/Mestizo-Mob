import axios from "axios";

<<<<<<< HEAD
const API_URL = "http://127.0.0.1/api/productos";
=======
const API_URL = "http://192.168.1.9:8000/api/productos";
>>>>>>> 866ce42bd45244c01549e8ff8f1afcbe1b9edf9f

export const getProductos = async (params = {}) => {
  try {
    const response = await axios.get(API_URL, { params });
    return response.data;
  } catch (error) {
    console.error("Error al traer productos:", error);
    return [];
  }
};

export const getCategorias = async () => {
  try {
<<<<<<< HEAD
    const response = await axios.get("http://127.0.0.1:8000/api/categorias");
=======
    const response = await axios.get("http://192.168.1.9:8000/api/categorias");
>>>>>>> 866ce42bd45244c01549e8ff8f1afcbe1b9edf9f
    return response.data;
  } catch (error) {
    console.error("Error al traer categorías:", error);
    return [];
  }
};
