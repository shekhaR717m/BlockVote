// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title Voting
 * @dev Implements blockchain-based voting with one-person-one-vote enforcement
 */
contract Voting {
    struct Candidate {
        uint256 id;
        string name;
        uint256 voteCount;
    }

    address public admin;
    string public electionName;
    bool public electionEnded;
    
    mapping(uint256 => Candidate) public candidates;
    mapping(address => bool) public authorizedVoters;
    mapping(address => bool) public hasVoted;
    
    uint256 public candidatesCount;
    uint256 public totalVotes;

    event VoterAuthorized(address indexed voter);
    event CandidateAdded(uint256 indexed candidateId, string name);
    event VoteCast(address indexed voter, uint256 indexed candidateId, uint256 timestamp);
    event ElectionEnded(uint256 timestamp);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can perform this action");
        _;
    }

    modifier electionActive() {
        require(!electionEnded, "Election has ended");
        _;
    }

    constructor(string memory _electionName) {
        admin = msg.sender;
        electionName = _electionName;
        electionEnded = false;
    }

    /**
     * @dev Add a new candidate to the election
     * @param _name Name of the candidate
     */
    function addCandidate(string memory _name) public onlyAdmin electionActive {
        candidatesCount++;
        candidates[candidatesCount] = Candidate(candidatesCount, _name, 0);
        emit CandidateAdded(candidatesCount, _name);
    }

    /**
     * @dev Authorize a voter to participate in the election
     * @param _voter Address of the voter to authorize
     */
    function authorizeVoter(address _voter) public onlyAdmin electionActive {
        require(!authorizedVoters[_voter], "Voter already authorized");
        authorizedVoters[_voter] = true;
        emit VoterAuthorized(_voter);
    }

    /**
     * @dev Authorize multiple voters at once
     * @param _voters Array of voter addresses to authorize
     */
    function authorizeVoters(address[] memory _voters) public onlyAdmin electionActive {
        for (uint256 i = 0; i < _voters.length; i++) {
            if (!authorizedVoters[_voters[i]]) {
                authorizedVoters[_voters[i]] = true;
                emit VoterAuthorized(_voters[i]);
            }
        }
    }

    /**
     * @dev Cast a vote for a candidate
     * @param _candidateId ID of the candidate to vote for
     */
    function vote(uint256 _candidateId) public electionActive {
        require(authorizedVoters[msg.sender], "Not authorized to vote");
        require(!hasVoted[msg.sender], "Already voted");
        require(_candidateId > 0 && _candidateId <= candidatesCount, "Invalid candidate");

        hasVoted[msg.sender] = true;
        candidates[_candidateId].voteCount++;
        totalVotes++;

        emit VoteCast(msg.sender, _candidateId, block.timestamp);
    }

    /**
     * @dev End the election (admin only)
     */
    function endElection() public onlyAdmin {
        require(!electionEnded, "Election already ended");
        electionEnded = true;
        emit ElectionEnded(block.timestamp);
    }

    /**
     * @dev Get candidate details
     * @param _candidateId ID of the candidate
     */
    function getCandidate(uint256 _candidateId) public view returns (
        uint256 id,
        string memory name,
        uint256 voteCount
    ) {
        require(_candidateId > 0 && _candidateId <= candidatesCount, "Invalid candidate");
        Candidate memory candidate = candidates[_candidateId];
        return (candidate.id, candidate.name, candidate.voteCount);
    }

    /**
     * @dev Get vote count for a specific candidate
     * @param _candidateId ID of the candidate
     */
    function getCandidateVotes(uint256 _candidateId) public view returns (uint256) {
        require(_candidateId > 0 && _candidateId <= candidatesCount, "Invalid candidate");
        return candidates[_candidateId].voteCount;
    }

    /**
     * @dev Check if an address has voted
     * @param _voter Address to check
     */
    function voterHasVoted(address _voter) public view returns (bool) {
        return hasVoted[_voter];
    }

    /**
     * @dev Check if an address is authorized to vote
     * @param _voter Address to check
     */
    function isAuthorizedVoter(address _voter) public view returns (bool) {
        return authorizedVoters[_voter];
    }

    /**
     * @dev Get election results (winner)
     */
    function getWinner() public view returns (uint256 winnerId, string memory winnerName, uint256 winnerVoteCount) {
        require(electionEnded, "Election has not ended yet");
        require(candidatesCount > 0, "No candidates");

        uint256 maxVotes = 0;
        uint256 winningCandidate = 0;

        for (uint256 i = 1; i <= candidatesCount; i++) {
            if (candidates[i].voteCount > maxVotes) {
                maxVotes = candidates[i].voteCount;
                winningCandidate = i;
            }
        }

        require(winningCandidate > 0, "No winner");
        return (
            candidates[winningCandidate].id,
            candidates[winningCandidate].name,
            candidates[winningCandidate].voteCount
        );
    }
}
