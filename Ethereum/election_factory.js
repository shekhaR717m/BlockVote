import web3 from './web3';
import ElectionFactory from './Build/ElectionFact.json';

console.log('🧪 election_factory.js loaded — web3 type:', typeof web3);
console.log('🧪 election_factory.js address in file (hardcoded):', '0x50A1a4813F7c8DB5430214E96C291B68D0cFE833');


const instance = new web3.eth.Contract(
  ElectionFactory.abi,
  "0x50A1a4813F7c8DB5430214E96C291B68D0cFE833"
);


export default instance;